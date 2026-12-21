"use client";

import { useEffect, useRef, useState } from "react";
import { DateField } from "@/components/ui/date-field";

/**
 * Ô ngày dd/mm/yyyy (như màn Tạo đơn) cho bộ lọc tự áp dụng: chọn hoặc gõ xong một ngày là lọc ngay,
 * như ô ngày cũ của trình duyệt (Owner 21/12: không dùng ô mm/dd/yyyy).
 */
export function FilterDateField({ name, label, defaultValue = "" }: { name: string; label: string; defaultValue?: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(defaultValue);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    anchor.current?.closest("form")?.requestSubmit();
  }, [value]);
  return <span ref={anchor} className="filter-date-field">
    <DateField name={name} label={label} defaultValue={defaultValue} onChange={setValue} />
  </span>;
}
