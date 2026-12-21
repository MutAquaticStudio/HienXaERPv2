import { MessageCircle, Phone } from "lucide-react";
import { telHref } from "@/modules/portal/presentation";
import { zaloChatLink } from "@/modules/zalo/customer-messages";

/** A number that can be dialled: at least 8 digits once spaces, dots and dashes are taken out. */
export function callableNumber(phone: string | null | undefined) {
  const value = phone?.trim() ?? "";
  return value.replace(/\D/g, "").length >= 8 ? value : null;
}

/**
 * Gọi và Zalo một chạm (Owner 21/12): Gọi mở tel:số, Zalo mở https://zalo.me/số. Không có số (hoặc số không gọi được)
 * thì không hiện gì; số không phải di động Việt Nam thì chỉ có Gọi. `who` đặt vào tên nút cho người đọc màn hình.
 */
export function ContactButtons({ phone, who, callLabel = "Gọi", className = "", withZalo = true }: {
  phone: string | null | undefined; who?: string; callLabel?: string; className?: string; withZalo?: boolean;
}) {
  const number = callableNumber(phone);
  if (!number) return null;
  const zalo = withZalo ? zaloChatLink(number) : null;
  return <span className={`contact-buttons ${className}`.trim()}>
    <a className="button button-secondary contact-button" href={telHref(number)} aria-label={`${who && callLabel === "Gọi" ? `Gọi ${who}` : callLabel} (${number})`}>
      <Phone aria-hidden size={18} />{callLabel}</a>
    {zalo && <a className="button button-secondary contact-button contact-zalo" href={zalo} target="_blank" rel="noreferrer"
      aria-label={who ? `Zalo ${who} (${number})` : `Zalo ${number}`}><MessageCircle aria-hidden size={18} />Zalo</a>}
  </span>;
}
