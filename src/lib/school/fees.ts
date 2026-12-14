/**
 * Frais de scolarité — fonctions PURES (aucun accès base de données),
 * couvertes par tests/fees.test.ts. Les montants sont des entiers en FCFA (XAF).
 *
 * Règles :
 *  - remises/bourses : un pourcentage réduit chaque rubrique visée ; un montant fixe est
 *    déduit des rubriques visées en commençant par la dernière échéance (ce qui est dû en
 *    premier reste dû en premier) ; une rubrique ne descend jamais sous 0 ;
 *  - paiements : imputés automatiquement, dans l'ordre chronologique, sur la rubrique la plus
 *    ancienne restant due (échéance croissante) ; l'excédent éventuel devient un crédit (avance).
 */

export const FEE_ITEM_TYPES = [
  "INSCRIPTION",
  "APEE",
  "TRANCHE_1",
  "TRANCHE_2",
  "TRANCHE_3",
  "TENUE",
  "AUTRE",
] as const;
export type FeeItemType = (typeof FEE_ITEM_TYPES)[number];

export const FEE_ITEM_LABEL: Record<FeeItemType, string> = {
  INSCRIPTION: "Inscription",
  APEE: "APEE",
  TRANCHE_1: "Tranche 1",
  TRANCHE_2: "Tranche 2",
  TRANCHE_3: "Tranche 3",
  TENUE: "Tenue",
  AUTRE: "Autre",
};

export type FeeItemInput = {
  id: string;
  type: FeeItemType;
  label: string;
  amount: number;
  dueDate: Date;
  order?: number;
};

export type DiscountInput = {
  id?: string;
  kind: "AMOUNT" | "PERCENT";
  /** Montant FCFA (AMOUNT) ou pourcentage 0–100 (PERCENT). */
  value: number;
  /** Rubrique visée ; null = toutes les rubriques. */
  feeItemType: FeeItemType | null;
};

export type AdjustedItem = FeeItemInput & { original: number; discount: number };

function assertInt(n: number, what: string) {
  if (!Number.isInteger(n)) throw new Error(`${what} doit être un entier (FCFA)`);
}

function byDueDate(a: FeeItemInput, b: FeeItemInput) {
  const d = a.dueDate.getTime() - b.dueDate.getTime();
  if (d !== 0) return d;
  const o = (a.order ?? 0) - (b.order ?? 0);
  if (o !== 0) return o;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Applique remises et bourses : renvoie les rubriques triées par échéance avec leur montant net. */
export function applyDiscounts(items: FeeItemInput[], discounts: DiscountInput[]): AdjustedItem[] {
  const sorted = [...items].sort(byDueDate);
  const adjusted: AdjustedItem[] = sorted.map((it) => {
    assertInt(it.amount, "Le montant");
    return { ...it, original: it.amount, discount: 0 };
  });
  const targets = (d: DiscountInput) =>
    adjusted.filter((it) => d.feeItemType === null || it.type === d.feeItemType);

  // Pourcentages d'abord (calculés sur le montant d'origine), puis montants fixes.
  for (const d of discounts.filter((x) => x.kind === "PERCENT")) {
    const pct = Math.min(Math.max(d.value, 0), 100);
    for (const it of targets(d)) {
      const cut = Math.min(Math.round((it.original * pct) / 100), it.amount);
      it.amount -= cut;
      it.discount += cut;
    }
  }
  for (const d of discounts.filter((x) => x.kind === "AMOUNT")) {
    assertInt(d.value, "La remise");
    let left = Math.max(d.value, 0);
    for (const it of [...targets(d)].reverse()) {
      if (left <= 0) break;
      const cut = Math.min(left, it.amount);
      it.amount -= cut;
      it.discount += cut;
      left -= cut;
    }
  }
  return adjusted;
}

export type PaymentInput = { id: string; amount: number; paidAt: Date };

export type ItemBalance = {
  id: string;
  type: FeeItemType;
  label: string;
  dueDate: Date;
  original: number;
  discount: number;
  due: number;
  paid: number;
  remaining: number;
};

export type PaymentAllocation = {
  paymentId: string;
  allocations: { itemId: string; label: string; amount: number }[];
  /** Part du paiement non imputée (avance / trop-perçu). */
  excess: number;
};

export type StudentBalance = {
  items: ItemBalance[];
  payments: PaymentAllocation[];
  totalDue: number;
  totalPaid: number;
  /** Reste à payer (≥ 0). */
  balance: number;
  /** Trop-perçu (≥ 0). */
  credit: number;
};

/** Impute les paiements (ordre chronologique) sur les rubriques les plus anciennes. */
export function allocatePayments(items: AdjustedItem[], payments: PaymentInput[]): StudentBalance {
  const balances: ItemBalance[] = [...items].sort(byDueDate).map((it) => ({
    id: it.id,
    type: it.type,
    label: it.label,
    dueDate: it.dueDate,
    original: it.original,
    discount: it.discount,
    due: it.amount,
    paid: 0,
    remaining: it.amount,
  }));

  const orderedPayments = [...payments].sort(
    (a, b) => a.paidAt.getTime() - b.paidAt.getTime() || (a.id < b.id ? -1 : 1)
  );
  const allocations: PaymentAllocation[] = [];
  for (const p of orderedPayments) {
    assertInt(p.amount, "Le paiement");
    if (p.amount <= 0) throw new Error("Un paiement doit être strictement positif");
    let left = p.amount;
    const parts: PaymentAllocation["allocations"] = [];
    for (const b of balances) {
      if (left <= 0) break;
      if (b.remaining <= 0) continue;
      const take = Math.min(left, b.remaining);
      b.remaining -= take;
      b.paid += take;
      left -= take;
      parts.push({ itemId: b.id, label: b.label, amount: take });
    }
    allocations.push({ paymentId: p.id, allocations: parts, excess: left });
  }

  const totalDue = balances.reduce((s, b) => s + b.due, 0);
  const totalPaid = orderedPayments.reduce((s, p) => s + p.amount, 0);
  return {
    items: balances,
    payments: allocations,
    totalDue,
    totalPaid,
    balance: Math.max(totalDue - totalPaid, 0),
    credit: Math.max(totalPaid - totalDue, 0),
  };
}

/** Rubriques échues (date dépassée) et non soldées à la date donnée. */
export function overdueItems(balance: StudentBalance, today: Date): ItemBalance[] {
  const day = startOfDay(today).getTime();
  return balance.items.filter((it) => it.remaining > 0 && startOfDay(it.dueDate).getTime() < day);
}

/** Montant échu restant à payer à la date donnée. */
export function overdueAmount(balance: StudentBalance, today: Date): number {
  return overdueItems(balance, today).reduce((s, it) => s + it.remaining, 0);
}

/** Calcul complet pour un élève : remises + imputation. */
export function computeStudentBalance(
  items: FeeItemInput[],
  discounts: DiscountInput[],
  payments: PaymentInput[]
): StudentBalance {
  return allocatePayments(applyDiscounts(items, discounts), payments);
}

/** Taux de recouvrement en % (0–100, 2 décimales) ; null si rien n'est dû. */
export function collectionRate(totalPaid: number, totalDue: number): number | null {
  if (totalDue <= 0) return null;
  return Math.round((Math.min(totalPaid, totalDue) / totalDue) * 10000) / 100;
}

/** "125000" → "125 000 FCFA" (espaces simples, compatibles WhatsApp/SMS). */
export function formatXAF(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const digits = Math.abs(Math.round(amount)).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${grouped} FCFA`;
}

/** Numéro de reçu : REC-2026-000042. */
export function formatReceiptNumber(year: number, seq: number): string {
  return `REC-${year}-${String(seq).padStart(6, "0")}`;
}

/** Minuit UTC du jour (les dates sans heure sont stockées à minuit UTC). */
export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export const PAYMENT_METHOD_LABEL = {
  ESPECES: "Espèces",
  MTN_MOMO: "MTN Mobile Money",
  ORANGE_MONEY: "Orange Money",
  VIREMENT: "Virement bancaire",
} as const;

const UNITS = [
  "zÃ©ro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize",
];
const TENS = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante"];

function below100(n: number): string {
  if (n < 17) return UNITS[n];
  if (n < 20) return `dix-${UNITS[n - 10]}`;
  if (n < 70) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    if (u === 0) return TENS[t];
    return u === 1 ? `${TENS[t]} et un` : `${TENS[t]}-${UNITS[u]}`;
  }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${below100(n - 60)}`;
  if (n === 80) return "quatre-vingts";
  return `quatre-vingt-${below100(n - 80)}`;
}

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const head = h === 0 ? "" : h === 1 ? "cent" : `${UNITS[h]} cent${r === 0 ? "s" : ""}`;
  if (r === 0) return head || "zÃ©ro";
  return head ? `${head} ${below100(r)}` : below100(r);
}

/** Montant entier en toutes lettres (orthographe traditionnelle) : 125000 â†’ Â« cent vingt-cinq mille Â». */
export function amountInWords(amount: number): string {
  if (!Number.isInteger(amount) || amount < 0) throw new Error("Montant entier positif attendu");
  if (amount === 0) return "zÃ©ro";
  const parts: string[] = [];
  const billions = Math.floor(amount / 1_000_000_000);
  const millions = Math.floor((amount % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((amount % 1_000_000) / 1000);
  const rest = amount % 1000;
  if (billions) parts.push(`${below1000(billions)} milliard${billions > 1 ? "s" : ""}`);
  if (millions) parts.push(`${below1000(millions)} million${millions > 1 ? "s" : ""}`);
  if (thousands) parts.push(thousands === 1 ? "mille" : `${below1000(thousands).replace(/cents$/, "cent")} mille`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}
