import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { allowWriting, discardFileTarget, fileTargetSupported, forgetFileTarget, pickFileTarget, rememberedFileTarget, rememberFileTarget, writeFileTarget, type FileTarget } from "./export-file-target";

/** The few IndexedDB calls the module makes, over a Map that outlives each "connection". */
function fakeIndexedDb(options: { broken?: boolean } = {}) {
  const kept = new Map<string, unknown>();
  let created = false;
  const later = (run: () => void) => { queueMicrotask(run); };
  return { kept, open() {
    const opening: Record<string, unknown> = {};
    later(() => {
      if (options.broken) { opening.error = new Error("blocked"); (opening.onerror as () => void)?.(); return; }
      const database = { close: vi.fn(), createObjectStore: () => { created = true; }, transaction() {
        if (!created) throw new Error("no store");
        const transaction: Record<string, unknown> = { objectStore: () => ({
          get: (key: string) => ({ result: kept.get(key) }),
          put: (value: unknown, key: string) => { kept.set(key, value); return { result: key }; },
          delete: (key: string) => { kept.delete(key); return { result: undefined }; },
        }) };
        later(() => (transaction.oncomplete as () => void)?.());
        return transaction;
      } };
      opening.result = database;
      if (!created) (opening.onupgradeneeded as () => void)?.();
      (opening.onsuccess as () => void)?.();
    });
    return opening;
  } };
}
const error = (name: string) => Object.assign(new Error(name), { name });
const target = (parts: Partial<FileTarget> = {}): FileTarget => ({ name: "Công nợ khách hàng.xlsx", queryPermission: vi.fn(async () => "granted" as const),
  requestPermission: vi.fn(async () => "granted" as const), createWritable: vi.fn(), ...parts });

beforeEach(() => { vi.stubGlobal("indexedDB", fakeIndexedDb()); Object.defineProperty(window, "isSecureContext", { value: true, configurable: true }); });
afterEach(() => { vi.unstubAllGlobals(); delete (window as { showSaveFilePicker?: unknown }).showSaveFilePicker; });

it("is offered only where the browser can write to a chosen file", () => {
  expect(fileTargetSupported()).toBe(false);
  (window as { showSaveFilePicker?: unknown }).showSaveFilePicker = vi.fn();
  expect(fileTargetSupported()).toBe(true);
  Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
  expect(fileTargetSupported()).toBe(false);
});

it("remembers the chosen file per export on this computer, and forgets it on request", async () => {
  expect(await rememberedFileTarget("customers")).toBeNull();
  const file = target();
  await rememberFileTarget("customers", file);
  expect(await rememberedFileTarget("customers")).toBe(file);
  expect(await rememberedFileTarget("reports")).toBeNull();
  await forgetFileTarget("customers");
  expect(await rememberedFileTarget("customers")).toBeNull();
});

it("remembers nothing, without failing, when the browser refuses storage", async () => {
  vi.stubGlobal("indexedDB", fakeIndexedDb({ broken: true }));
  await expect(rememberFileTarget("customers", target())).resolves.toBeUndefined();
  await expect(rememberedFileTarget("customers")).resolves.toBeNull();
  await expect(forgetFileTarget("customers")).resolves.toBeUndefined();
});

it("asks where to save with an Excel file name ready, and takes closing the window as no choice", async () => {
  const file = target();
  const show = vi.fn(async () => file);
  (window as { showSaveFilePicker?: unknown }).showSaveFilePicker = show;
  expect(await pickFileTarget("Công nợ khách hàng.xlsx")).toBe(file);
  expect(show).toHaveBeenCalledWith({ id: "hx-xuat-excel", suggestedName: "Công nợ khách hàng.xlsx", startIn: "documents",
    types: [{ description: "Excel", accept: { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] } }] });
  show.mockRejectedValueOnce(error("AbortError"));
  expect(await pickFileTarget("x.xlsx")).toBeNull();
  show.mockRejectedValueOnce(error("SecurityError"));
  await expect(pickFileTarget("x.xlsx")).rejects.toThrow("SecurityError");
});

it("asks the person again only when the browser no longer holds their yes", async () => {
  const granted = target();
  expect(await allowWriting(granted)).toBe(true);
  expect(granted.requestPermission).not.toHaveBeenCalled();
  const asked = target({ queryPermission: vi.fn(async () => "prompt" as const) });
  expect(await allowWriting(asked)).toBe(true);
  expect(asked.requestPermission).toHaveBeenCalledWith({ mode: "readwrite" });
  expect(await allowWriting(target({ queryPermission: vi.fn(async () => "prompt" as const), requestPermission: vi.fn(async () => "denied" as const) }))).toBe(false);
  expect(await allowWriting(target({ queryPermission: vi.fn(async () => { throw error("SecurityError"); }) }))).toBe(false);
});

it("replaces what is in the file, and tells a missing file from one it cannot write", async () => {
  const data = new Blob(["x"]);
  const writing = { write: vi.fn(async () => undefined), close: vi.fn(async () => undefined), abort: vi.fn(async () => undefined) };
  expect(await writeFileTarget(target({ createWritable: vi.fn(async () => writing) }), data)).toBe("written");
  expect(writing.write).toHaveBeenCalledWith(data);
  expect(writing.close).toHaveBeenCalledTimes(1);
  expect(await writeFileTarget(target({ createWritable: vi.fn(async () => { throw error("NotFoundError"); }) }), data)).toBe("missing");
  // Open in Excel: the browser cannot swap the new content in. Nothing half-written is left behind.
  const locked = { ...writing, close: vi.fn(async () => { throw error("NoModificationAllowedError"); }), abort: vi.fn(async () => undefined) };
  expect(await writeFileTarget(target({ createWritable: vi.fn(async () => locked) }), data)).toBe("blocked");
  expect(locked.abort).toHaveBeenCalledTimes(1);
});

it("takes away an empty first file when asked, and never fails doing so", async () => {
  const remove = vi.fn(async () => undefined);
  await discardFileTarget(target({ remove }));
  expect(remove).toHaveBeenCalledTimes(1);
  await expect(discardFileTarget(target({ remove: vi.fn(async () => { throw error("InvalidModificationError"); }) }))).resolves.toBeUndefined();
  await expect(discardFileTarget(target())).resolves.toBeUndefined();
});
