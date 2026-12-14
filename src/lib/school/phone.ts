/**
 * Numéros camerounais : 9 chiffres, mobiles commençant par 6, fixes par 2.
 * Formats acceptés : "677 12 34 56", "677-12-34-56", "+237 677123456", "00237677123456", "237677123456".
 * Sortie normalisée E.164 : "+237677123456".
 */
export function normalizeCameroonPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/[\s.\-()/]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith("00237")) digits = digits.slice(5);
  else if (digits.startsWith("237") && digits.length === 12) digits = digits.slice(3);
  if (!/^[26]\d{8}$/.test(digits)) return null;
  return `+237${digits}`;
}

/** "+237677123456" → "+237 6 77 12 34 56" pour l'affichage. */
export function formatCameroonPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+237(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  if (!m) return e164;
  return `+237 ${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}`;
}

/** Lien wa.me avec message prérempli (aucune API payante). null si le numéro est invalide. */
export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  const normalized = normalizeCameroonPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized.slice(1)}?text=${encodeURIComponent(message)}`;
}
