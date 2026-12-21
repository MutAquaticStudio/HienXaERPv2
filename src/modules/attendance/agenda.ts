/**
 * Lịch hôm nay của một người (Owner 16/12/2026), ngoài ca làm: phiếu giao đã phân cho người đó có hẹn hôm nay hoặc đã trễ
 * mà chưa giao, và việc dịch vụ được giao (Giao việc) có hẹn hôm nay hoặc đã trễ mà chưa xong.
 */
export type AgendaDelivery = { id: string; delivery_number: string; customer_name_snapshot: string | null; scheduled_at: string | null;
  execution_state: string; employee_id: string | null };
export type AgendaJob = { id: string; job_number: string; customer_name: string | null; service_type: string | null; scheduled_start: string | null;
  execution_state: string; employee_id: string | null };
/** `customer` comes first on the list, `number` small after it (Owner 21/12); `title` is the kind of job, empty for a delivery. */
export type AgendaItem = { id: string; href: string; number: string; customer: string; title: string; at: string; late: boolean };
export type Agenda = { deliveries: AgendaItem[]; jobs: AgendaItem[] };

/**
 * What the page must load so the count is right: everything due today, plus older ones still open. Loading the whole
 * 60-day window instead hit the 1000-row cap of the API and silently dropped late deliveries (Owner 21/12: Trường had
 * 4 phiếu giao but the line said 2).
 */
export const dueFilter = (open: readonly string[], column: string, todayStartIso: string) =>
  `execution_state.in.(${open.join(",")}),${column}.gte."${todayStartIso}"`;

/** Not yet delivered: assigned, on the way, at the site. */
export const OPEN_DELIVERY_STATES = ["ASSIGNED", "DISPATCHED", "ARRIVED"] as const;
/** Not yet done: scheduled or being done. */
export const OPEN_JOB_STATES = ["SCHEDULED", "IN_PROGRESS"] as const;

/** Start of a business day (Asia/Ho_Chi_Minh, UTC+7, no daylight saving) as an instant. */
export const dayStart = (day: string) => new Date(`${day}T00:00:00+07:00`).getTime();

function due(at: string | null, state: string, open: readonly string[], day: string) {
  if (!at || state === "CANCELLED") return null;
  const time = Date.parse(at);
  const start = dayStart(day), end = start + 86_400_000;
  if (time >= start && time < end) return { late: false };
  if (time < start && open.includes(state)) return { late: true };
  return null;
}

export function agendaByPerson(deliveries: AgendaDelivery[], jobs: AgendaJob[], day: string) {
  const agenda = new Map<string, Agenda>();
  const of = (id: string) => { const current = agenda.get(id) ?? { deliveries: [], jobs: [] }; agenda.set(id, current); return current; };
  for (const row of deliveries) {
    const when = row.employee_id ? due(row.scheduled_at, row.execution_state, OPEN_DELIVERY_STATES, day) : null;
    if (!when) continue;
    of(row.employee_id!).deliveries.push({ id: row.id, href: `/admin/deliveries/${row.id}`, number: row.delivery_number,
      customer: row.customer_name_snapshot ?? "", title: "", at: row.scheduled_at!, late: when.late });
  }
  for (const row of jobs) {
    const when = row.employee_id ? due(row.scheduled_start, row.execution_state, OPEN_JOB_STATES, day) : null;
    if (!when) continue;
    of(row.employee_id!).jobs.push({ id: row.id, href: `/admin/service-jobs/${row.id}`, number: row.job_number,
      customer: row.customer_name ?? "", title: row.service_type ?? "", at: row.scheduled_start!, late: when.late });
  }
  for (const entry of agenda.values()) {
    entry.deliveries.sort((a, b) => a.at.localeCompare(b.at));
    entry.jobs.sort((a, b) => a.at.localeCompare(b.at));
  }
  return agenda;
}

/** "7 phiếu giao · 1 việc", "2 phiếu giao", "1 việc"; empty when there is nothing. */
export function agendaSummary(entry: Agenda | undefined) {
  if (!entry) return "";
  return [entry.deliveries.length ? `${entry.deliveries.length} phiếu giao` : null, entry.jobs.length ? `${entry.jobs.length} việc` : null].filter(Boolean).join(" · ");
}
