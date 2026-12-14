import { describe, expect, it } from "vitest";
import {
  allocatePayments,
  amountInWords,
  applyDiscounts,
  collectionRate,
  computeStudentBalance,
  formatReceiptNumber,
  formatXAF,
  overdueAmount,
  overdueItems,
  type FeeItemInput,
} from "@/lib/school/fees";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const items: FeeItemInput[] = [
  { id: "t2", type: "TRANCHE_2", label: "Tranche 2", amount: 30000, dueDate: d("2026-12-01") },
  { id: "ins", type: "INSCRIPTION", label: "Inscription", amount: 10000, dueDate: d("2026-09-07") },
  { id: "t1", type: "TRANCHE_1", label: "Tranche 1", amount: 40000, dueDate: d("2026-10-15") },
  { id: "t3", type: "TRANCHE_3", label: "Tranche 3", amount: 25000, dueDate: d("2027-02-15") },
];

describe("remises et bourses", () => {
  it("pourcentage sur une rubrique précise", () => {
    const adj = applyDiscounts(items, [{ kind: "PERCENT", value: 50, feeItemType: "TRANCHE_1" }]);
    expect(adj.find((i) => i.id === "t1")).toMatchObject({ amount: 20000, discount: 20000, original: 40000 });
    expect(adj.find((i) => i.id === "t2")?.amount).toBe(30000);
  });
  it("montant fixe déduit à partir de la dernière échéance", () => {
    const adj = applyDiscounts(items, [{ kind: "AMOUNT", value: 30000, feeItemType: null }]);
    expect(adj.map((i) => [i.id, i.amount])).toEqual([
      ["ins", 10000],
      ["t1", 40000],
      ["t2", 25000],
      ["t3", 0],
    ]);
  });
  it("une rubrique ne devient jamais négative", () => {
    const adj = applyDiscounts(items, [
      { kind: "PERCENT", value: 100, feeItemType: "INSCRIPTION" },
      { kind: "AMOUNT", value: 5000, feeItemType: "INSCRIPTION" },
    ]);
    expect(adj.find((i) => i.id === "ins")?.amount).toBe(0);
  });
  it("refuse les montants non entiers (FCFA)", () => {
    expect(() =>
      applyDiscounts([{ ...items[0], amount: 100.5 }], [])
    ).toThrow();
  });
});

describe("imputation des paiements", () => {
  it("impute sur la rubrique la plus ancienne d'abord", () => {
    const bal = computeStudentBalance(items, [], [{ id: "p1", amount: 25000, paidAt: d("2026-09-10") }]);
    expect(bal.payments[0].allocations).toEqual([
      { itemId: "ins", label: "Inscription", amount: 10000 },
      { itemId: "t1", label: "Tranche 1", amount: 15000 },
    ]);
    expect(bal.items.find((i) => i.id === "t1")?.remaining).toBe(25000);
    expect(bal.totalDue).toBe(105000);
    expect(bal.totalPaid).toBe(25000);
    expect(bal.balance).toBe(80000);
    expect(bal.credit).toBe(0);
  });
  it("traite les paiements dans l'ordre chronologique", () => {
    const bal = computeStudentBalance(items, [], [
      { id: "late", amount: 5000, paidAt: d("2026-11-01") },
      { id: "early", amount: 10000, paidAt: d("2026-09-08") },
    ]);
    expect(bal.payments.map((p) => p.paymentId)).toEqual(["early", "late"]);
    expect(bal.payments[0].allocations[0]).toMatchObject({ itemId: "ins", amount: 10000 });
    expect(bal.payments[1].allocations[0]).toMatchObject({ itemId: "t1", amount: 5000 });
  });
  it("trop-perçu : crédit, solde à 0", () => {
    const bal = computeStudentBalance(items, [], [{ id: "p", amount: 120000, paidAt: d("2026-09-08") }]);
    expect(bal.balance).toBe(0);
    expect(bal.credit).toBe(15000);
    expect(bal.payments[0].excess).toBe(15000);
    expect(bal.items.every((i) => i.remaining === 0)).toBe(true);
  });
  it("remise + paiements combinés", () => {
    const bal = computeStudentBalance(
      items,
      [{ kind: "PERCENT", value: 50, feeItemType: null }],
      [{ id: "p", amount: 20000, paidAt: d("2026-09-08") }]
    );
    // dû : 5000 + 20000 + 15000 + 12500 = 52500
    expect(bal.totalDue).toBe(52500);
    expect(bal.balance).toBe(32500);
  });
  it("refuse un paiement nul ou négatif", () => {
    expect(() => allocatePayments(applyDiscounts(items, []), [{ id: "x", amount: 0, paidAt: d("2026-09-08") }])).toThrow();
  });
});

describe("échéances, recouvrement, formats", () => {
  it("rubriques échues non soldées", () => {
    const bal = computeStudentBalance(items, [], [{ id: "p", amount: 30000, paidAt: d("2026-09-08") }]);
    const today = d("2026-12-14");
    expect(overdueItems(bal, today).map((i) => i.id)).toEqual(["t1", "t2"]);
    expect(overdueAmount(bal, today)).toBe(20000 + 30000);
    // le jour de l'échéance n'est pas encore « en retard »
    expect(overdueItems(bal, d("2026-12-01")).map((i) => i.id)).toEqual(["t1"]);
  });
  it("taux de recouvrement", () => {
    expect(collectionRate(50000, 200000)).toBe(25);
    expect(collectionRate(300000, 200000)).toBe(100);
    expect(collectionRate(0, 0)).toBeNull();
    expect(collectionRate(1, 3)).toBe(33.33);
  });
  it("formats FCFA et numéro de reçu", () => {
    expect(formatXAF(125000)).toBe("125 000 FCFA");
    expect(formatXAF(0)).toBe("0 FCFA");
    expect(formatXAF(1234567)).toBe("1 234 567 FCFA");
    expect(formatReceiptNumber(2026, 42)).toBe("REC-2026-000042");
  });
});

describe("montant en lettres (reÃ§us)", () => {
  it.each([
    [1, "un"],
    [21, "vingt et un"],
    [71, "soixante et onze"],
    [80, "quatre-vingts"],
    [91, "quatre-vingt-onze"],
    [200, "deux cents"],
    [250, "deux cent cinquante"],
    [1000, "mille"],
    [2000, "deux mille"],
    [25000, "vingt-cinq mille"],
    [125000, "cent vingt-cinq mille"],
    [200000, "deux cent mille"],
    [1500000, "un million cinq cent mille"],
  ])("%i â†’ %s", (n, words) => {
    expect(amountInWords(n)).toBe(words);
  });
});
