import { describe, expect, it } from "vitest";
import { attendanceWeek, bookWorkEarnings, businessMonth, dailyEarnings, dayEarning, monthEarnings } from "./earnings";

const worked = (work_date: string, late = 0, early = 0) => ({ work_date, status: "WORKED", clock_in_at: `${work_date}T01:00:00Z`, clock_out_at: `${work_date}T10:00:00Z`,
  late_minutes: late, early_minutes: early, overtime_minutes: 0 });

describe("worker earnings card (concept cổng thợ)", () => {
  it("splits this business month into time pay, trips (with count) and the rest, in whole đồng", () => {
    const result = monthEarnings([
      { id: "1", type: "FIXED_MONTHLY", amount_vnd: "6500000", occurred_at: "2026-10-31T02:00:00Z" },
      { id: "2", type: "PER_TRIP", amount_vnd: "100000", occurred_at: "2026-10-05T03:00:00Z" },
      { id: "3", type: "DELIVERY_PIECEWORK", amount_vnd: "100000", occurred_at: "2026-10-06T03:00:00Z" },
      { id: "4", type: "BONUS", amount_vnd: "150000", occurred_at: "2026-10-07T03:00:00Z" },
      // 30/09 23:30 in Hà Nội is still September even though it is 16:30Z of the 30th; 31/10 18:00Z is already November.
      { id: "5", type: "PER_TRIP", amount_vnd: "999", occurred_at: "2026-09-30T16:30:00Z" },
      { id: "6", type: "PER_TRIP", amount_vnd: "999", occurred_at: "2026-10-31T18:00:00Z" },
    ], "2026-10");
    expect(result).toMatchObject({ total: "6850000", time: "6500000", trips: "200000", tripCount: 2, other: "150000" });
    expect(result.items.map((item) => item.id)).toEqual(["1", "2", "3", "4"]);
    expect(businessMonth("2026-10-31T18:00:00Z")).toBe("2026-11");
  });

  it("marks the week: done, late with the reason, today, planned shifts and days off", () => {
    const week = attendanceWeek("2026-10-26", "2026-10-29", [worked("2026-10-26"), worked("2026-10-27"), worked("2026-10-28", 12)],
      ["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30"]);
    expect(week.days.map((day) => `${day.weekday} ${day.day} ${day.tone}`)).toEqual([
      "T2 26 done", "T3 27 done", "T4 28 late", "T5 29 today", "T6 30 planned", "T7 31 off", "CN 1 off"]);
    expect(week.days[2].note).toBe("vào ca trễ 12 phút");
    expect({ worked: week.worked, scheduled: week.scheduled }).toEqual({ worked: 3, scheduled: 5 });
  });
});

describe("worker earnings by day (Owner 03/12: xem thu nhập từng ngày)", () => {
  const rows = [
    { id: "1", type: "PER_TRIP", amount_vnd: "100000", occurred_at: "2026-12-02T03:00:00Z" },
    { id: "2", type: "PER_TRIP", amount_vnd: "120000", occurred_at: "2026-12-02T08:00:00Z" },
    { id: "3", type: "BONUS", amount_vnd: "50000", occurred_at: "2026-12-02T09:00:00Z" },
    { id: "4", type: "PER_DAY", amount_vnd: "300000", occurred_at: "2026-12-01T03:00:00Z" },
    // 01/12 18:00Z is already 02/12 in Hà Nội; 30/11 17:30Z is 01/12.
    { id: "5", type: "PER_TRIP", amount_vnd: "10", occurred_at: "2026-12-01T18:00:00Z" },
    { id: "6", type: "PER_TRIP", amount_vnd: "7", occurred_at: "2026-11-30T17:30:00Z" },
  ];
  it("groups by business day, newest first, with the split per day", () => {
    const days = dailyEarnings(rows, "2026-12");
    expect(days.map((day) => day.date)).toEqual(["2026-12-02", "2026-12-01"]);
    expect(days[0]).toMatchObject({ total: "270010", trips: "220010", tripCount: 3, other: "50000" });
    expect(days[1]).toMatchObject({ total: "300007", time: "300000", trips: "7", tripCount: 1 });
  });
  it("returns an empty day for a date with nothing", () => {
    expect(dayEarning(rows, "2026-12-05")).toMatchObject({ total: "0", items: [] });
  });
});

describe("công tạm tính theo bảng công (Owner 23/12/2026)", () => {
  it("turns each share into a line of its work day, counted apart from trips", () => {
    const items = bookWorkEarnings([
      { id: "a", date: "2026-12-12", source: "SO", row: 7, type: "Giao hàng", uom: "Chuyến", quantity: "1", rate_vnd: "120000", amount_vnd: "120000", customer: "Khách A", item: "Cát đen" },
      { id: "b", date: "2026-12-13", source: "GHI_CONG", code: "XUC-1", type: "Máy xúc", uom: "Giờ", quantity: "2.5", rate_vnd: "0", amount_vnd: "300000" },
      { id: "c", date: "bad", source: "SO", type: "x", uom: "x", quantity: "1", rate_vnd: "0", amount_vnd: "1" },
    ]);
    expect(items.map(({ id, title, detail }) => ({ id, title, detail }))).toEqual([
      { id: "cong-a", title: "Khách A", detail: "Cát đen · 1 Chuyến × 120.000 ₫" },
      { id: "cong-b", title: "Máy xúc", detail: "2,5 Giờ · mã XUC-1" },
    ]);
    const month = monthEarnings(items, "2026-12");
    expect(month).toMatchObject({ total: "420000", work: "420000", workCount: 2, trips: "0", tripCount: 0 });
    expect(dayEarning(items, "2026-12-13")).toMatchObject({ total: "300000", workCount: 1 });
    expect(dailyEarnings(items, "2026-12").map((day) => day.date)).toEqual(["2026-12-13", "2026-12-12"]);
  });
});
