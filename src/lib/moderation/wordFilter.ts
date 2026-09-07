// Lightweight profanity / risk-keyword filter — a cheap safety net, not full moderation.
// Matches are masked and the message is flagged for a later admin review.
const BLOCKED_TERMS = [
  "connard",
  "connasse",
  "encul",
  "pute",
  "salope",
  "batard",
  "bâtard",
  "nique",
  "merde",
  "fdp",
  "fuck",
  "bitch",
  "asshole",
  "numéro de téléphone",
  "mon adresse",
  "ton adresse",
];

const BLOCKED_REGEX = new RegExp(
  `\\b(${BLOCKED_TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "gi"
);

export function moderateMessage(body: string): { body: string; flagged: boolean } {
  if (!BLOCKED_REGEX.test(body)) {
    return { body, flagged: false };
  }
  BLOCKED_REGEX.lastIndex = 0;
  const masked = body.replace(BLOCKED_REGEX, (match) => "*".repeat(match.length));
  return { body: masked, flagged: true };
}
