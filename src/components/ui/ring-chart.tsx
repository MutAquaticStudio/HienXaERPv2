import type { ReactNode } from "react";

export type RingPart = { label: string; value: bigint; color: string; display: string };

const R = 52;
const STROKE = 14;
const CIRCUMFERENCE = 2 * Math.PI * R;
const GAP = (2 / CIRCUMFERENCE) * 1000; // 2px khe giữa các phần, tính theo pathLength 1000

/**
 * Vòng tròn chia phần (Owner 15/12: báo cáo dạng vòng cho dễ hình dung). Bên cạnh luôn có chú thích tên · số tiền · %,
 * nên màu không phải nguồn thông tin duy nhất; rê chuột vào từng phần cũng hiện tên và số.
 */
export function RingChart({ parts, label, center, sub }: { parts: RingPart[]; label: string; center: ReactNode; sub?: ReactNode }) {
  const shown = parts.filter((part) => part.value > 0n);
  const total = shown.reduce((sum, part) => sum + part.value, 0n);
  let start = 0;
  const share = (value: bigint) => total > 0n ? Number((value * 1000n) / total) / 10 : 0;
  const percent = (value: bigint) => total > 0n ? `${Number((value * 100n + total / 2n) / total)}%` : "0%";
  return <div className="ring-chart">
    <div className="ring-figure">
      <svg viewBox="0 0 132 132" role="img" aria-label={`${label}: ${shown.map((part) => `${part.label} ${part.display} (${percent(part.value)})`).join(", ")}`}>
        <circle cx="66" cy="66" r={R} fill="none" stroke="var(--ring-track, #eee8e1)" strokeWidth={STROKE} />
        {total > 0n && shown.map((part) => {
          const size = share(part.value) * 10;
          const dash = shown.length > 1 ? Math.max(size - GAP, 0.5) : 1000;
          const segment = <circle key={part.label} cx="66" cy="66" r={R} fill="none" stroke={part.color} strokeWidth={STROKE} pathLength={1000}
            strokeDasharray={`${dash} ${1000 - dash}`} strokeDashoffset={-start} transform="rotate(-90 66 66)">
            <title>{`${part.label}: ${part.display} (${percent(part.value)})`}</title></circle>;
          start += size;
          return segment;
        })}
      </svg>
      <div className="ring-center"><strong>{center}</strong>{sub && <small>{sub}</small>}</div>
    </div>
    <ul className="ring-legend">{shown.map((part) => <li key={part.label}>
      <i style={{ background: part.color }} aria-hidden /><span>{part.label} <small>{percent(part.value)}</small></span><strong>{part.display}</strong>
    </li>)}</ul>
  </div>;
}
