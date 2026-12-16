import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionNotice } from "@/components/sales/action-notice";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { createServerSupabase } from "@/lib/supabase/server";
import { assignWorkItemAction, publishWorkItemAction } from "@/modules/workforce/actions";
import { boardPeople, freePeople, type BoardPerson, type BoardWorker } from "@/modules/workforce/assign-board";
import { listFieldStaff, onlyFieldStaff } from "@/modules/workforce/field-staff";

type Job = { id: string; job_number: string; customer_name: string; site_name: string | null; service_type: string; scheduled_start: string;
  execution_state: string; work_item_id: string | null; work_state: string | null; work_version: number | null };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const SUGGEST = 3;

/**
 * Giao việc gọn (Nhân công gọn phần 3): việc dịch vụ chưa có người làm ở trên, mỗi việc có nút "Giao cho <thợ rảnh>" (người đang
 * trong ca trước), chọn thợ khác, hoặc "Để thợ tự nhận"; bên dưới là ai đang làm gì. Chuyến giao hàng vẫn phân ở Giao hàng.
 * Dùng đúng lệnh giao việc của trang công việc dịch vụ.
 */
export default async function AssignWorkPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const access = await requireInternalPermission("workforce.read");
  const query = await searchParams;
  const canAssign = access.permissions.has("work.manage");
  const canService = access.permissions.has("service.read");
  const canDelivery = access.permissions.has("delivery.read");
  const supabase = await createServerSupabase();
  const none = Promise.resolve({ data: [], error: null, count: 0 });
  const [workerResult, shiftResult, jobResult, deliveryResult, staffResult] = await Promise.all([
    supabase.from("workforce_read").select("id, display_name, active, work_item_id, current_work").eq("branch_id", access.branchId).order("display_name"),
    supabase.from("attendance_records").select("employee_id").eq("branch_id", access.branchId).eq("work_date", today()).not("clock_in_at", "is", null).is("clock_out_at", null),
    canService ? supabase.from("service_job_read").select("id, job_number, customer_name, site_name, service_type, scheduled_start, execution_state, work_item_id, work_state, work_version")
      .eq("branch_id", access.branchId).eq("execution_state", "SCHEDULED").order("scheduled_start").limit(50) : none,
    canDelivery ? supabase.from("delivery_read").select("id", { count: "exact", head: true }).eq("branch_id", access.branchId).eq("execution_state", "PLANNED") : none,
    listFieldStaff(supabase, access.branchId),
  ]);
  if (workerResult.error || jobResult.error || staffResult.error) throw new Error("Không tải được việc cần giao.");
  const inShift = new Set(((shiftResult.data ?? []) as { employee_id: string }[]).map((row) => row.employee_id));
  // Owner 16/12: only workers, drivers and warehouse staff — never the owner, accountant or a manager.
  const people = boardPeople(onlyFieldStaff((workerResult.data ?? []) as BoardWorker[], staffResult.data ?? []), inShift);
  const free = freePeople(people);
  const jobs = ((jobResult.data ?? []) as Job[]).filter((job) => !job.work_item_id || job.work_state === "AVAILABLE");
  const deliveriesWaiting = deliveryResult.count ?? 0;

  const assignButtons = (job: Job) => {
    const published = !!job.work_item_id;
    const fields = (person: BoardPerson | null) => <>
      <input type="hidden" name="serviceJobId" value={job.id} /><input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="back" value="giao-viec" />
      {published ? <><input type="hidden" name="workItemId" value={job.work_item_id!} /><input type="hidden" name="version" value={job.work_version ?? 1} /></>
        : <input type="hidden" name="assignmentMode" value="DIRECT" />}
      {person && <input type="hidden" name="employeeId" value={person.id} />}
    </>;
    const action = published ? assignWorkItemAction : publishWorkItemAction;
    return <div className="assign-picks">
      {free.slice(0, SUGGEST).map((person, index) => <form key={person.id} action={action}>{fields(person)}
        <button className={`button ${index === 0 ? "button-primary" : "button-secondary"}`} type="submit">Giao cho {person.name}{person.inShift ? " · đang trong ca" : ""}</button></form>)}
      <details className="att-more"><summary>Giao cho người khác</summary>
        <form action={action} className="bank-waiting-choose">{fields(null)}
          <label className="sr-only" htmlFor={`assign-${job.id}`}>Người làm</label>
          <select id={`assign-${job.id}`} name="employeeId" required defaultValue=""><option value="" disabled>Chọn người làm</option>
            {people.map((person) => <option key={person.id} value={person.id}>{person.name}{person.works.length ? " (đang có việc)" : ""}</option>)}</select>
          <button className="button button-primary" type="submit">Giao việc</button>
        </form></details>
      {!published && <form action={publishWorkItemAction}>
        <input type="hidden" name="serviceJobId" value={job.id} /><input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="back" value="giao-viec" />
        <input type="hidden" name="assignmentMode" value="POOL_CLAIM" /><input type="hidden" name="employeeId" value="" />
        <button className="bank-waiting-skip" type="submit">Để thợ tự nhận trên app</button></form>}
    </div>;
  };

  return <div className="page-stack debts assign-work">
    <header className="page-heading"><div><h1>Giao việc</h1>
      <p className="lede">Việc chưa có người làm và ai đang làm gì · <Link href="/admin/nhan-cong">Hôm nay ai làm</Link></p></div></header>
    <ActionNotice notice={query.notice} error={query.error} />

    {deliveriesWaiting > 0 && <Link className="cash-day-waiting" href="/admin/giao-hang">
      <strong>{deliveriesWaiting} chuyến giao hàng chưa có người chở</strong><span>Phân xe và tài xế ở Giao hàng — bấm để mở</span></Link>}

    {canService && <section className="buying-section" aria-labelledby="assign-jobs">
      <h2 id="assign-jobs">Việc chưa có người làm <span className="muted">{jobs.length}</span></h2>
      {!jobs.length ? <p className="empty-inline debts-empty">Việc dịch vụ nào cũng đã có người làm.</p>
        : <ul className="debts-list">{jobs.map((job) => <li key={job.id} className="bank-waiting-card">
          <div className="month-person-head"><strong>{job.service_type}</strong><span>{formatBusinessDateTime(job.scheduled_start)}</span></div>
          <p className="muted assign-where">{job.customer_name}{job.site_name ? ` · ${job.site_name}` : ""} · <Link href={`/admin/service-jobs/${job.id}`}>{job.job_number}</Link>
            {job.work_state === "AVAILABLE" ? " · đang chờ thợ tự nhận" : ""}</p>
          {canAssign ? assignButtons(job) : <p className="muted">Cần quyền giao việc do quản lý cấp.</p>}
        </li>)}</ul>}
    </section>}

    <section className="buying-section" aria-labelledby="assign-people">
      <h2 id="assign-people">Ai đang làm gì</h2>
      {!people.length ? <p className="empty-inline debts-empty">Chi nhánh chưa có nhân viên đang làm việc.</p>
        : <ul className="simple-stock-list">{people.map((person) => <li key={person.id} className="simple-stock-row assign-person">
          <div className="simple-stock-name"><strong>{person.name}</strong>{person.works.map((work) => <small key={work}>{work}</small>)}</div>
          <span className={`today-badge ${person.works.length ? "working" : person.inShift ? "waiting" : ""}`}>{person.works.length ? "Đang có việc" : person.inShift ? "Rảnh · trong ca" : "Rảnh"}</span>
        </li>)}</ul>}
    </section>
    <p className="muted">{canService && <><Link href="/admin/service-jobs">Tất cả công việc dịch vụ</Link> · </>}<Link href="/admin/workforce">Nhân sự & công việc đầy đủ</Link></p>
  </div>;
}
