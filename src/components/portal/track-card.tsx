import Link from "next/link";
import { CheckCircle2, ChevronRight, Clock, MapPin, Package, Truck } from "lucide-react";
import type { OrderTrack, TrackTone } from "@/modules/portal/tracking";
import styles from "./portal.module.css";

const TRACK_ICON: Record<TrackTone, typeof Truck> = { wait: Clock, prep: Package, road: Truck, here: MapPin, done: CheckCircle2 };
const TRACK_STEP: Record<TrackTone, number> = { wait: 1, prep: 2, road: 3, here: 4, done: 5 };

/** One running order on the home page: the plain status first, then the times and the driver. */
/** `goods`: what the order holds ("3 xe Cát đen · 20 bao Xi măng") — shown in place of the order number when known. */
export function TrackCard({ href, number, site, track, goods }: { href: string; number?: string; site?: string; track: OrderTrack; goods?: string }) {
  const Icon = TRACK_ICON[track.tone];
  return <Link className={styles.trackCard} data-tone={track.tone} href={href} aria-label={`Đơn ${number ?? ""}: ${track.title}`}>
    <span className={styles.currentTop}><span>{[goods || number || "Đơn hàng", site].filter(Boolean).join(" · ")}</span><ChevronRight aria-hidden size={18} /></span>
    <span className={styles.trackMain}><span className={styles.trackIcon}><Icon aria-hidden size={24} /></span>
      <span><strong>{track.title}</strong>
        {track.detail.length > 0 && <small>{track.detail.join(" · ")}</small>}
        {track.driver && <small>Xe giao: {track.driver}</small>}</span></span>
    <span className={styles.trackSteps} aria-hidden="true">{[1, 2, 3, 4, 5].map((step) => <span key={step} data-on={step <= TRACK_STEP[track.tone] || undefined} />)}</span>
  </Link>;
}
