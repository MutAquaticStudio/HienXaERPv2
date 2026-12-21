import { expect, it } from "vitest";
import { agendaByPerson, agendaSummary, dueFilter, type AgendaDelivery, type AgendaJob } from "./agenda";

const delivery = (id: string, at: string | null, state: string, employee: string | null = "t"): AgendaDelivery =>
  ({ id, delivery_number: id.toUpperCase(), customer_name_snapshot: "Khách", scheduled_at: at, execution_state: state, employee_id: employee });
const job = (id: string, at: string, state: string): AgendaJob =>
  ({ id, job_number: id.toUpperCase(), customer_name: "Khách", service_type: "Máy xúc", scheduled_start: at, execution_state: state, employee_id: "t" });

it("counts today's deliveries and jobs, and late ones not yet done, per person", () => {
  const agenda = agendaByPerson([
    delivery("d1", "2026-12-16T02:00:00Z", "ASSIGNED"),
    delivery("d2", "2026-12-15T23:30:00Z", "VERIFIED"), // 06:30 on 16/12 in Việt Nam: today, even though delivered
    delivery("d3", "2026-12-14T01:00:00Z", "DISPATCHED"), // late, still on the way
    delivery("d4", "2026-12-14T01:00:00Z", "VERIFIED"), // late but done: not listed
    delivery("d5", "2026-12-16T03:00:00Z", "CANCELLED"),
    delivery("d6", "2026-12-17T01:00:00Z", "ASSIGNED"), // tomorrow
    delivery("d7", null, "ASSIGNED"),
    delivery("d8", "2026-12-16T02:00:00Z", "ASSIGNED", null),
  ], [job("j1", "2026-12-16T01:00:00Z", "SCHEDULED"), job("j2", "2026-12-10T01:00:00Z", "IN_PROGRESS"), job("j3", "2026-12-10T01:00:00Z", "VERIFIED")], "2026-12-16");
  const truong = agenda.get("t")!;
  expect(truong.deliveries.map((item) => [item.number, item.late])).toEqual([["D3", true], ["D2", false], ["D1", false]]);
  expect(truong.jobs.map((item) => [item.number, item.late])).toEqual([["J2", true], ["J1", false]]);
  expect(agendaSummary(truong)).toBe("3 phiếu giao · 2 việc");
  expect(truong.deliveries[0]).toMatchObject({ customer: "Khách", title: "" });
  expect(truong.jobs[0]).toMatchObject({ customer: "Khách", title: "Máy xúc" });
  expect(agendaSummary(undefined)).toBe("");
  expect(agendaSummary({ deliveries: [], jobs: truong.jobs })).toBe("2 việc");
});

it("loads only what is due today or still open, so old finished deliveries cannot crowd out late ones", () => {
  expect(dueFilter(["ASSIGNED", "DISPATCHED"], "scheduled_at", "2026-12-20T17:00:00.000Z"))
    .toBe('execution_state.in.(ASSIGNED,DISPATCHED),scheduled_at.gte."2026-12-20T17:00:00.000Z"');
});
