import { expect, it } from "vitest";
import { changeText, simpleKind, simplePeriod } from "./simple-period";

it("kỳ tới hôm nay, so với cùng số ngày của kỳ trước", () => {
  expect(simplePeriod("hom-nay", "2026-12-15")).toMatchObject({ from: "2026-12-15", to: "2026-12-15", prevFrom: "2026-12-14", prevTo: "2026-12-14" });
  // 15/12/2026 là thứ Ba: tuần từ thứ Hai 14/12; tuần trước thứ Hai 7/12 tới thứ Ba 8/12.
  expect(simplePeriod("tuan", "2026-12-15")).toMatchObject({ from: "2026-12-14", prevFrom: "2026-12-07", prevTo: "2026-12-08" });
  expect(simplePeriod("thang", "2026-12-15")).toMatchObject({ from: "2026-12-01", prevFrom: "2026-11-01", prevTo: "2026-11-15" });
  // 31/3: tháng 2 chỉ tới 28.
  expect(simplePeriod("thang", "2027-03-31")).toMatchObject({ prevFrom: "2027-02-01", prevTo: "2027-02-28" });
  expect(simplePeriod("tuan", "2026-12-20").from).toBe("2026-12-14");
  expect(simpleKind("la")).toBe("thang");
});

it("tăng giảm theo phần trăm", () => {
  expect(changeText(112n, 100n)).toEqual({ up: true, text: "+12%" });
  expect(changeText(95n, 100n)).toEqual({ up: false, text: "−5%" });
  expect(changeText(5n, 0n)).toBeNull();
  expect(changeText(null, 100n)).toBeNull();
});
