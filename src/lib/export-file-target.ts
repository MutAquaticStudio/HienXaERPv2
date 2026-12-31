/**
 * Owner 31/12/2026: "mỗi lần xuất thì vào luôn file cũ, không lên thêm file mới". A browser that can write to a file on
 * the computer (Chrome, Edge, Cốc Cốc on a computer) is asked once where the file goes; that choice stays on the computer,
 * and every later export replaces what is in the same file. Browsers without it (phones, Firefox, Safari) keep downloading.
 *
 * The browser only ever hands over the one file the person picked, and asks them again before writing after a restart.
 */
type Permission = "granted" | "denied" | "prompt";
type Writing = { write(data: Blob): Promise<void>; close(): Promise<void>; abort?(): Promise<void> };
/** The part of the browser's file handle used here. */
export type FileTarget = {
  readonly name: string;
  queryPermission(options: { mode: "readwrite" }): Promise<Permission>;
  requestPermission(options: { mode: "readwrite" }): Promise<Permission>;
  createWritable(): Promise<Writing>;
  remove?(): Promise<void>;
};
type SavePicker = (options: { id: string; suggestedName: string; startIn: "documents"; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileTarget>;

const DATABASE = "hx-export-files";
const STORE = "targets";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const picker = () => (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
const named = (error: unknown, name: string) => typeof error === "object" && error !== null && (error as { name?: unknown }).name === name;

/** Whether this browser can keep writing to one chosen file. Only in a page of its own: a framed page may not ask. */
export function fileTargetSupported() {
  return typeof window !== "undefined" && window.isSecureContext && window.self === window.top && typeof picker() === "function" && typeof indexedDB !== "undefined";
}

function inStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => { opening.result.createObjectStore(STORE); };
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      try {
        const transaction = database.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        transaction.oncomplete = () => { database.close(); resolve(request.result); };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      } catch (error) { database.close(); reject(error); }
    };
  });
}

/** The file chosen earlier on this computer for `key`, or null. A browser that refuses storage simply remembers nothing. */
export function rememberedFileTarget(key: string): Promise<FileTarget | null> {
  return inStore<FileTarget | undefined>("readonly", (store) => store.get(key)).then((target) => target ?? null, () => null);
}
export function rememberFileTarget(key: string, target: FileTarget): Promise<void> {
  return inStore("readwrite", (store) => store.put(target, key)).then(() => undefined, () => undefined);
}
export function forgetFileTarget(key: string): Promise<void> {
  return inStore("readwrite", (store) => store.delete(key)).then(() => undefined, () => undefined);
}

/**
 * The computer's own "Lưu thành" window. Must be called straight from a click, before any slow work. Null when the person
 * closed it. Picking a file that exists empties it at once, after the computer's own "replace?" question.
 */
export async function pickFileTarget(suggestedName: string): Promise<FileTarget | null> {
  const show = picker();
  if (!show) throw new Error("FILE_TARGET_UNSUPPORTED");
  try { return await show({ id: "hx-xuat-excel", suggestedName, startIn: "documents", types: [{ description: "Excel", accept: { [XLSX]: [".xlsx"] } }] }); }
  catch (error) { if (named(error, "AbortError")) return null; throw error; }
}

/** May the page write to the file now? Asks the person when the browser wants to hear it again; call it straight from a click. */
export async function allowWriting(target: FileTarget) {
  try {
    if (await target.queryPermission({ mode: "readwrite" }) === "granted") return true;
    return await target.requestPermission({ mode: "readwrite" }) === "granted";
  } catch { return false; }
}

/**
 * Replaces what is in the file. "missing": the file was deleted or moved. "blocked": it could not be written, most often
 * because it is open in Excel. Either way the file keeps what it had.
 */
export async function writeFileTarget(target: FileTarget, data: Blob): Promise<"written" | "missing" | "blocked"> {
  let writing: Writing | undefined;
  try {
    writing = await target.createWritable();
    await writing.write(data);
    await writing.close();
    return "written";
  } catch (error) {
    try { await writing?.abort?.(); } catch { /* nothing was written */ }
    return named(error, "NotFoundError") ? "missing" : "blocked";
  }
}

/** Takes away the empty file a first choice leaves behind when the export then fails. */
export async function discardFileTarget(target: FileTarget) {
  try { await target.remove?.(); } catch { /* an empty file stays; the next export fills it */ }
}
