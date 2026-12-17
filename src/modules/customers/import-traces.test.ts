import { expect, it } from "vitest";
import { realCreditLimit, visibleInternalNote } from "./import-traces";

it("treats the 10 tỷ import placeholder and an empty limit as no limit, keeps a real one", () => {
  expect(realCreditLimit("10000000000")).toBeNull();
  expect(realCreditLimit(10000000000)).toBeNull();
  expect(realCreditLimit(null)).toBeNull();
  expect(realCreditLimit("")).toBeNull();
  expect(realCreditLimit("50000000")).toBe(50000000n);
  expect(realCreditLimit("0")).toBe(0n);
});

it("hides the import trace and keeps the rest of the note", () => {
  expect(visibleInternalNote("Nhập từ sổ Demo ver3.")).toBeNull();
  expect(visibleInternalNote("Nhập từ sổ Demo ver3. Không có SĐT")).toBe("Không có SĐT");
  expect(visibleInternalNote("Nhập từ sổ Demo ver3. SĐT gốc 0981168486HX")).toBe("SĐT gốc 0981168486HX");
  expect(visibleInternalNote("Khách lẻ tại kho (nhập từ sổ Demo ver3)")).toBe("Khách lẻ tại kho");
  expect(visibleInternalNote("Giao trước 7h\nNhập từ sổ Demo ver3.")).toBe("Giao trước 7h");
  expect(visibleInternalNote("Khách quen, gọi trước")).toBe("Khách quen, gọi trước");
  expect(visibleInternalNote(null)).toBeNull();
  expect(visibleInternalNote("   ")).toBeNull();
});
