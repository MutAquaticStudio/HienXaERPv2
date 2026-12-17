// Owner 17/12/2026: customers imported from the old sales book carry two traces that are not real data.
// - credit limit 10.000.000.000 đ: a placeholder set at import, not a limit anyone approved → shown as "Chưa đặt hạn mức".
// - the note line "Nhập từ sổ Demo ver3": an import trace, not a note for people → hidden; the rest of the note stays.
// Display only: the stored values are unchanged until the Owner approves a data change.

/** The placeholder limit written by the sales-book import (10 tỷ đồng). */
export const IMPORT_PLACEHOLDER_CREDIT_LIMIT_VND = 10_000_000_000n;

/** The limit someone really set, or null when there is none (empty, or the import placeholder). */
export function realCreditLimit(value: string | number | bigint | null | undefined): bigint | null {
  if (value === null || value === undefined || value === "") return null;
  let amount: bigint;
  try { amount = BigInt(value); } catch { return null; }
  return amount === IMPORT_PLACEHOLDER_CREDIT_LIMIT_VND ? null : amount;
}

export const NO_CREDIT_LIMIT_LABEL = "Chưa đặt hạn mức";

const TRACE = /\(?\s*nhập từ sổ demo ver3\s*\)?\s*\.?/giu;

/** The internal note without the import trace; null when nothing else is written. */
export function visibleInternalNote(note: string | null | undefined): string | null {
  if (!note) return null;
  const lines = note.split(/\r?\n/).map((line) => {
    if (!TRACE.test(line)) return line.trimEnd();
    TRACE.lastIndex = 0;
    return line.replace(TRACE, " ").replace(/\s{2,}/g, " ").replace(/^[\s.,;:–-]+/, "").replace(/[\s,;:–-]+$/, "").trim();
  });
  const text = lines.join("\n").replace(/^\s*\n+|\n+\s*$/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return text || null;
}
