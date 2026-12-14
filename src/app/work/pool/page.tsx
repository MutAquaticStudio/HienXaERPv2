import { workKindLabel } from "@/modules/portal/presentation";
import Link from "next/link";

import { ClaimDeliveryCard } from "@/components/portal/claim-delivery-card";
import { ClaimJobButton } from "@/components/portal/claim-job-button";
import styles from "@/components/portal/portal.module.css";
import { getWorkerDeliveryPool, getWorkerPortalSnapshot } from "@/modules/portal/actions";

export default async function WorkPoolPage() {
  const [snapshot, deliveries] = await Promise.all([getWorkerPortalSnapshot(), getWorkerDeliveryPool()]);
  const empty = !snapshot.pool.length && !deliveries.length;
  return (
    <div className={styles.page}>
      <header className={styles.sectionHead}>
        <div>
          <h1>Nhận việc</h1>
          <p>Ai bấm nhận trước thì được việc.</p>
        </div>
      </header>
      {deliveries.length > 0 && <section aria-labelledby="pool-deliveries" className={styles.grid}>
        <h2 id="pool-deliveries" className={styles.claimLabel}>Giao hàng ({deliveries.length})</h2>
        {deliveries.map((delivery) => <ClaimDeliveryCard delivery={delivery} key={delivery.id} />)}
      </section>}
      {snapshot.pool.length > 0 && <section aria-labelledby="pool-jobs" className={styles.grid}>
        {deliveries.length > 0 && <h2 id="pool-jobs" className={styles.claimLabel}>Việc dịch vụ ({snapshot.pool.length})</h2>}
        {snapshot.pool.map((job) => (
          <article className={styles.card + " " + styles.cardAccent} key={job.id}>
            <span className={styles.badge + " " + styles.badgeWarm}>{workKindLabel(job.kind)}</span>
            <h2>{job.customer_name ?? job.title ?? job.number}</h2>
            {job.customer_name && job.title && <p className={styles.claimPlace}>{job.title}</p>}
            <p className={styles.claimPlace}>{job.address ?? job.site_name ?? "Địa điểm sẽ cập nhật"}</p>
            <ClaimJobButton version={job.version} workItemId={job.id} />
            <Link className={styles.claimDetail} href={"/work/jobs/" + job.id}>Xem chi tiết</Link>
          </article>
        ))}
      </section>}
      {empty && <p className={styles.empty}>Chưa có việc mới để nhận. Quay lại sau nhé.</p>}
    </div>
  );
}
