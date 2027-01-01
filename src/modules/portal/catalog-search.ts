// Cổng khách dễ tìm hàng (UX-CUST-009: "gõ để lọc, không cần dấu"). The customer types the way they speak — no accents,
// a few words in any order, "thép" for what the price list calls "sắt", "d10" for "phi 10" — and still gets the goods.
// Nothing here decides what is sold or at what price: it only orders and narrows the catalog the database already returned.

const MARKS = /[\u0300-\u036f]/g;

/** "Xi măng Bút Sơn PC30" → "xi mang but son pc30": no accents, đ → d, lower case, anything else becomes a space. */
export function foldVietnamese(text: string) {
  return text.normalize("NFD").replace(MARKS, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Words the customer uses for the same goods. */
const ALIASES: Record<string, string[]> = { thep: ["sat"], sat: ["thep"], fi: ["phi"], xm: ["xi"] };

/** Letters people of the region swap when spelling by ear: s/x, tr/ch, l/n, d/gi/r, i/y, c/k/q. */
function soundFold(word: string) {
  return word.replace(/^tr/, "ch").replace(/^gi/, "d").replace(/^r/, "d").replace(/s/g, "x").replace(/l/g, "n").replace(/y/g, "i").replace(/[kq]/g, "c");
}

/** The words of a query. "d10", "phi14", "f6" mean the bar size 10, 14, 6; a lone "phi" / "fi" beside other words adds nothing. */
function queryTokens(query: string) {
  const words = foldVietnamese(query).split(" ").filter(Boolean).map((word) => /^(?:phi|fi|f|d)(\d+)$/.exec(word)?.[1] ?? word);
  const telling = words.filter((word) => word !== "phi" && word !== "fi");
  return telling.length ? telling : words;
}

/** One insertion, deletion or swap of a letter apart (or equal). */
function withinOneEdit(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 1) return false;
  let start = 0;
  while (start < left.length && start < right.length && left[start] === right[start]) start += 1;
  let endLeft = left.length;
  let endRight = right.length;
  while (endLeft > start && endRight > start && left[endLeft - 1] === right[endRight - 1]) { endLeft -= 1; endRight -= 1; }
  return endLeft - start <= 1 && endRight - start <= 1;
}

export type SearchText = { name: string; code?: string | null; more?: Array<string | null | undefined> };
type Entry = { nameWords: string[]; words: string[]; joined: string; code: string; numbers: string[]; rawName: string };

function entryOf(text: SearchText): Entry {
  const name = foldVietnamese(text.name);
  const code = foldVietnamese(text.code ?? "").replace(/ /g, "");
  const all = [name, code, ...(text.more ?? []).map((part) => foldVietnamese(part ?? ""))].filter(Boolean).join(" ");
  return { nameWords: name.split(" "), words: all.split(" "), joined: all.replace(/ /g, ""), code, numbers: all.match(/\d+/g) ?? [], rawName: text.name.toLocaleLowerCase("vi-VN") };
}

type Pass = "exact" | "sound" | "typo";

/**
 * How well one word of the query fits the goods: 0 = not at all. A number must be a whole number of the goods ("6" is not
 * "16"). The later passes keep what fits as typed and add: "sound" the word as it is heard, "typo" one wrong letter.
 */
function tokenScore(token: string, entry: Entry, pass: Pass): number {
  if (/^\d+$/.test(token)) return entry.numbers.includes(token) ? 2 : 0;
  if (entry.nameWords.includes(token)) return 3;
  if (entry.nameWords.some((word) => word.startsWith(token))) return 2;
  if (entry.words.some((word) => word.startsWith(token))) return 1;
  // "ximang", "catden" typed as one word; two letters only inside the code ("bs" of XIBS30).
  if ((token.length >= 3 && entry.joined.includes(token)) || (token.length === 2 && entry.code.includes(token))) return 1;
  if (pass === "exact") return 0;
  const heard = soundFold(token);
  if (entry.words.some((word) => soundFold(word).startsWith(heard))) return 1;
  // One wrong, missing or extra letter against the start of a word ("mamg" for "măng").
  return pass === "typo" && token.length >= 4
    && entry.words.some((word) => [token.length - 1, token.length, token.length + 1].some((length) => withinOneEdit(token, word.slice(0, length)))) ? 1 : 0;
}

function entryScore(tokens: string[], entry: Entry, pass: Pass) {
  let total = 0;
  for (const token of tokens) {
    const best = Math.max(tokenScore(token, entry, pass), ...(ALIASES[token] ?? []).map((alias) => tokenScore(alias, entry, pass)));
    if (!best) return 0;
    total += best;
  }
  return total;
}

/**
 * The goods a query finds, best first (goods that fit equally keep the catalog's order). Every word must fit the goods.
 * When nothing fits as typed, the same words are tried as they sound, then allowing one wrong letter in a word.
 * An empty query returns everything, unchanged.
 */
export function searchCatalog<T>(items: readonly T[], query: string, textOf: (item: T) => SearchText): T[] {
  const tokens = queryTokens(query);
  if (!tokens.length) return [...items];
  const entries = items.map((item) => ({ item, entry: entryOf(textOf(item)) }));
  const typed = query.trim().toLocaleLowerCase("vi-VN");
  for (const pass of ["exact", "sound", "typo"] as const) {
    const found = entries.flatMap(({ item, entry }, index) => {
      const score = entryScore(tokens, entry, pass);
      // Typed with its accents exactly as the goods are named ("đá" before "đặc").
      return score ? [{ item, index, score: score + (entry.rawName.includes(typed) ? 1 : 0) }] : [];
    });
    if (found.length) return found.sort((left, right) => right.score - left.score || left.index - right.index).map((row) => row.item);
  }
  return [];
}
