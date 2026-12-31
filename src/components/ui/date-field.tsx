"use client";

import { CalendarDays } from "lucide-react";
import { useId, useRef, useState } from "react";
import { businessDay, isBusinessDay, shiftBusinessDay } from "@/lib/core/business-time";

/** "16/12/2026" from "2026-12-16"; empty for anything else. */
export function displayDay(day: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

/**
 * What a person typed as a day, read as day/month/year whatever the browser language: "16/12/2026", "16-12-2026",
 * "16122026", "16/12" (this year). Returns "2026-12-16", "" for an empty box, or null when it is not a real day.
 */
export function parseDisplayDay(text: string, today = businessDay()): string | null {
  const value = text.trim();
  if (!value) return "";
  const digits = /^\d{8}$/.test(value) ? [value.slice(0, 2), value.slice(2, 4), value.slice(4)] : value.split(/[/.\-\s]+/);
  if (digits.length < 2 || digits.length > 3 || digits.some((part) => !/^\d+$/.test(part))) return null;
  const [day, month] = digits;
  let year = digits[2] ?? today.slice(0, 4);
  if (year.length === 2) year = `20${year}`;
  if (year.length !== 4 || day.length > 2 || month.length > 2) return null;
  const result = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isBusinessDay(result) ? result : null;
}

/** "8" → "08:00", "830" / "8h30" / "8:30" → "08:30"; "" for an empty box, null when it is not a time. */
export function parseDisplayTime(text: string): string | null {
  const value = text.trim().toLowerCase().replace(/\s+/g, "");
  if (!value) return "";
  const match = /^(\d{1,2})(?:[:h.]?(\d{2}))?h?$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  return hour < 24 && minute < 60 ? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : null;
}

/**
 * Ô chọn ngày luôn hiện dd/mm/yyyy (không theo ngôn ngữ trình duyệt), có nút nhanh "Hôm nay" / "Mai" và nút lịch.
 * Giá trị gửi đi giữ đúng kiểu ô ngày cũ: "YYYY-MM-DD", hoặc "YYYY-MM-DDTHH:mm" khi có giờ (`withTime`).
 */
export function DateField({ id, name, label, defaultValue = "", onChange, withTime = false, required = false, disabled = false, quick = true }: {
  id?: string; name: string; label: string; defaultValue?: string; onChange?: (value: string) => void;
  withTime?: boolean; required?: boolean; disabled?: boolean;
  /** Nút nhanh "Hôm nay" / "Mai"; tắt khi màn hình đã có nút chọn kỳ riêng. */
  quick?: boolean;
}) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-day`;
  const pickerRef = useRef<HTMLInputElement>(null);
  const [day, setDay] = useState(() => /^\d{4}-\d{2}-\d{2}/.test(defaultValue) ? defaultValue.slice(0, 10) : "");
  const [dayText, setDayText] = useState(() => displayDay(defaultValue));
  const [timeText, setTimeText] = useState(() => withTime ? defaultValue.slice(11, 16) : "");
  const [dayError, setDayError] = useState(false);
  const [timeError, setTimeError] = useState(false);
  const time = parseDisplayTime(timeText);
  const value = !day ? "" : withTime ? (time ? `${day}T${time}` : "") : day;

  function commit(nextDay: string, nextTime = time) {
    setDay(nextDay);
    setDayText(displayDay(nextDay));
    setDayError(false);
    onChange?.(!nextDay ? "" : withTime ? (nextTime ? `${nextDay}T${nextTime}` : "") : nextDay);
  }
  function readDay(text: string) {
    const parsed = parseDisplayDay(text);
    if (parsed === null) { setDayError(true); return; }
    commit(parsed);
  }
  function readTime(text: string) {
    const parsed = parseDisplayTime(text);
    if (parsed === null) { setTimeError(true); return; }
    setTimeError(false);
    setTimeText(parsed);
    onChange?.(day && parsed ? `${day}T${parsed}` : "");
  }
  function openPicker() {
    const picker = pickerRef.current;
    if (!picker) return;
    picker.value = day;
    try { picker.showPicker(); } catch { picker.focus(); picker.click(); }
  }
  const today = businessDay();
  const needTime = withTime && !!day && !time;
  const hintId = `${inputId}-hint`;

  return <div className="field date-field">
    <label htmlFor={inputId}>{label}</label>
    <div className="date-field-row">
      <div className="date-field-day">
        <input id={inputId} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" value={dayText} disabled={disabled}
          required={required} aria-invalid={dayError || undefined} aria-describedby={dayError || needTime ? hintId : undefined}
          onChange={(event) => { setDayText(event.target.value); setDayError(false); }}
          onBlur={(event) => readDay(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); readDay(event.currentTarget.value); } }} />
        <button type="button" className="date-field-calendar" aria-label={`Chọn ${label.toLowerCase()} trên lịch`} disabled={disabled} onClick={openPicker}>
          <CalendarDays aria-hidden size={18} /></button>
        <input ref={pickerRef} className="date-field-picker" type="date" tabIndex={-1} aria-hidden="true" defaultValue={day}
          onChange={(event) => { if (isBusinessDay(event.target.value)) commit(event.target.value); }} />
      </div>
      {withTime && <input className="date-field-time" type="text" inputMode="numeric" autoComplete="off" placeholder="giờ:phút" aria-label={`Giờ — ${label}`}
        value={timeText} disabled={disabled} required={!!day} aria-invalid={timeError || undefined}
        onChange={(event) => { setTimeText(event.target.value); setTimeError(false); }} onBlur={(event) => readTime(event.target.value)} />}
      {quick && <div className="date-field-quick" role="group" aria-label={`Chọn nhanh ${label.toLowerCase()}`}>
        <button type="button" aria-pressed={day === today} disabled={disabled} onClick={() => commit(today)}>Hôm nay</button>
        <button type="button" aria-pressed={day === shiftBusinessDay(today, 1)} disabled={disabled} onClick={() => commit(shiftBusinessDay(today, 1))}>Mai</button>
      </div>}
    </div>
    {dayError ? <small id={hintId} className="field-error">Ngày chưa đúng. Nhập theo kiểu ngày/tháng/năm, ví dụ {displayDay(today)}.</small>
      : timeError ? <small id={hintId} className="field-error">Giờ chưa đúng. Nhập kiểu 8:30 hoặc 14:00.</small>
      : needTime ? <small id={hintId} className="muted">Nhập thêm giờ, ví dụ 8:00.</small> : null}
    <input type="hidden" name={name} value={value} />
  </div>;
}

/**
 * Ô giờ luôn hiện kiểu 24 giờ ("15:46"), không theo ngôn ngữ máy (ô giờ của trình duyệt có thể hiện SA/CH, AM/PM).
 * Gõ được "8", "830", "8h30"; rời ô thì tự viết lại "08:30". Giá trị gửi đi giữ kiểu ô giờ cũ: "HH:mm".
 */
export function ClockInput({ id, name, defaultValue = "", required = false }: { id: string; name: string; defaultValue?: string; required?: boolean }) {
  const [text, setText] = useState(defaultValue);
  const [error, setError] = useState(false);
  const parsed = parseDisplayTime(text);
  return <>
    <input id={id} className="clock-input" type="text" inputMode="numeric" autoComplete="off" placeholder="giờ:phút" maxLength={5} value={text}
      required={required} aria-invalid={error || undefined} onChange={(event) => { setText(event.target.value); setError(false); }}
      onBlur={(event) => { const value = parseDisplayTime(event.target.value); if (value === null) setError(true); else setText(value); }} />
    <input type="hidden" name={name} value={parsed ?? text} />
  </>;
}
