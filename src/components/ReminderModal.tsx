'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Check, Clock, Loader2, Trash2, X } from 'lucide-react';
import type { Content, ContentPriority } from '@/lib/db';
import { PRIORITY_LABELS, PRIORITY_ORDER } from '@/lib/bdu-rules';

export const REMINDERS_UPDATED_EVENT = 'hangtr:reminders-updated';

export function emitRemindersUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(REMINDERS_UPDATED_EVENT));
  }
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildPresetDatetimeLocal(mode: '1h' | 'tomorrow9' | 'today15'): string {
  const d = new Date();
  if (mode === '1h') {
    d.setHours(d.getHours() + 1, 0, 0, 0);
  } else if (mode === 'tomorrow9') {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
  } else {
    d.setHours(15, 0, 0, 0);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isoDateToVn(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function vnDateToIso(vnDate: string): string | null {
  const m = vnDate.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    return null;
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function VnDateTimeField({
  value,
  onChange,
  placeholderDate = 'dd/mm/yyyy',
}: {
  value: string; // YYYY-MM-DDTHH:mm or ''
  onChange: (next: string) => void;
  placeholderDate?: string;
}) {
  const datePickerRef = useRef<HTMLInputElement | null>(null);

  const [isoDatePart, timePart] = value.includes('T') ? value.split('T') : ['', ''];
  const [hourVal, minuteVal] = timePart.includes(':') ? timePart.split(':') : ['09', '00'];

  const [dateInput, setDateInput] = useState<string>(() => isoDateToVn(isoDatePart));

  useEffect(() => {
    setDateInput(isoDateToVn(isoDatePart));
  }, [isoDatePart]);

  function openPicker() {
    const el = datePickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      el.showPicker();
    } else {
      el.focus();
      el.click();
    }
  }

  function handleDateTextChange(raw: string) {
    setDateInput(raw);
    if (!raw.trim()) {
      onChange('');
      return;
    }
    const iso = vnDateToIso(raw);
    if (iso) {
      onChange(`${iso}T${hourVal}:${minuteVal}`);
    }
  }

  function handleNativeDatePick(iso: string) {
    if (!iso) {
      onChange('');
      return;
    }
    setDateInput(isoDateToVn(iso));
    onChange(`${iso}T${hourVal}:${minuteVal}`);
  }

  function handleTimeChange(nextH: string, nextM: string) {
    const baseDate = isoDatePart || getTodayIsoDate();
    onChange(`${baseDate}T${nextH}:${nextM}`);
  }

  return (
    <div className="flex items-center gap-2">
      {/* Ô ngày chuẩn DD/MM/YYYY + icon lịch */}
      <div className="relative flex min-w-0 flex-1 items-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] pr-1.5 focus-within:border-[#E87AA4] focus-within:bg-white">
        <input
          type="text"
          value={dateInput}
          onChange={(e) => handleDateTextChange(e.target.value)}
          placeholder={placeholderDate}
          className="w-full min-w-0 bg-transparent px-3 py-2 text-xs font-semibold text-[#2D2328] placeholder:font-normal placeholder:text-[#A8929D] focus:outline-none"
        />
        <button
          type="button"
          onClick={openPicker}
          title="Chọn ngày từ lịch"
          aria-label="Chọn ngày từ lịch"
          className="shrink-0 rounded-lg p-1 text-[#7A636E] hover:text-[#E87AA4]"
        >
          <Calendar className="h-3.5 w-3.5" />
        </button>
        <input
          ref={datePickerRef}
          type="date"
          tabIndex={-1}
          value={isoDatePart}
          onChange={(e) => handleNativeDatePick(e.target.value)}
          className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
        />
      </div>

      {/* Ô giờ chuẩn 24h (HH : mm) */}
      <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5">
        <Clock className="h-3.5 w-3.5 text-[#7A636E]" />
        <select
          aria-label="Giờ"
          value={isoDatePart ? hourVal : '09'}
          onChange={(e) => handleTimeChange(e.target.value, minuteVal)}
          className="cursor-pointer bg-transparent text-xs font-semibold text-[#2D2328] focus:outline-none"
        >
          {HOURS_24.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="text-xs font-bold text-[#7A636E]">:</span>
        <select
          aria-label="Phút"
          value={isoDatePart ? minuteVal : '00'}
          onChange={(e) => handleTimeChange(hourVal, e.target.value)}
          className="cursor-pointer bg-transparent text-xs font-semibold text-[#2D2328] focus:outline-none"
        >
          {MINUTES_60.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          title="Xoá ngày giờ"
          aria-label="Xoá ngày giờ"
          className="shrink-0 rounded-lg p-1.5 text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

interface ReminderModalProps {
  open: boolean;
  content: Pick<
    Content,
    'id' | 'title' | 'priority' | 'reminder_at' | 'deadline_at' | 'reminder_note'
  > | null;
  onClose: () => void;
  onSaved: (message: string, updated?: Content) => Promise<void> | void;
}

export function ReminderModal({
  open,
  content,
  onClose,
  onSaved,
}: ReminderModalProps) {
  const [priority, setPriority] = useState<ContentPriority>('normal');
  const [reminderLocal, setReminderLocal] = useState('');
  const [deadlineLocal, setDeadlineLocal] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open && content) {
      setPriority(content.priority ?? 'normal');
      setReminderLocal(toDatetimeLocalValue(content.reminder_at));
      setDeadlineLocal(toDatetimeLocalValue(content.deadline_at));
      setNote(content.reminder_note ?? '');
      setErrorMsg(null);
    }
  }, [open, content]);

  if (!open || !content) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!content || saving) return;
    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/contents/${encodeURIComponent(String(content.id))}/reminder`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priority,
          reminder_at: reminderLocal ? new Date(reminderLocal).toISOString() : null,
          deadline_at: deadlineLocal ? new Date(deadlineLocal).toISOString() : null,
          reminder_note: note.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu nhắc hẹn.');
        return;
      }
      emitRemindersUpdated();
      await onSaved(`Đã lưu nhắc hẹn cho "${content.title}".`, data.content as Content);
      onClose();
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu nhắc hẹn.');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearReminder() {
    if (!content || saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${encodeURIComponent(String(content.id))}/reminder`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priority: 'normal',
          reminder_at: null,
          deadline_at: null,
          reminder_note: null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể tắt nhắc hẹn.');
        return;
      }
      emitRemindersUpdated();
      await onSaved(`Đã tắt nhắc hẹn cho "${content.title}".`, data.content as Content);
      onClose();
    } catch {
      setErrorMsg('Lỗi kết nối.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#F5DDE5] pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#2D2328]">Đặt nhắc hẹn &amp; Ưu tiên</h3>
              <p className="line-clamp-1 text-xs text-[#7A636E]">{content.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          {errorMsg ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </p>
          ) : null}

          {/* Mức độ ưu tiên */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#2D2328]">
              Mức độ ưu tiên
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {PRIORITY_ORDER.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    priority === p
                      ? p === 'urgent'
                        ? 'border-red-400 bg-red-500 text-white'
                        : p === 'high'
                          ? 'border-amber-400 bg-amber-500 text-white'
                          : 'border-[#E87AA4] bg-[#E87AA4] text-white'
                      : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:text-[#2D2328]'
                  }`}
                >
                  {PRIORITY_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Giờ nhắc hẹn */}
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
              <label className="text-xs font-semibold text-[#2D2328]">Ngày &amp; giờ nhắc hẹn</label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReminderLocal(buildPresetDatetimeLocal('1h'))}
                  className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                >
                  +1 tiếng
                </button>
                <span className="text-[#D8B9C6]">·</span>
                <button
                  type="button"
                  onClick={() => setReminderLocal(buildPresetDatetimeLocal('tomorrow9'))}
                  className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                >
                  Mai 09:00
                </button>
              </div>
            </div>
            <VnDateTimeField
              value={reminderLocal}
              onChange={setReminderLocal}
              placeholderDate="VD: 31/12/2026"
            />
          </div>

          {/* Hạn chót (tuỳ chọn) */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#2D2328]">
              <Calendar className="h-3.5 w-3.5 text-[#E87AA4]" />
              <span>Hạn chót hoàn thành (tuỳ chọn)</span>
            </label>
            <VnDateTimeField
              value={deadlineLocal}
              onChange={setDeadlineLocal}
              placeholderDate="VD: 31/12/2026"
            />
          </div>

          {/* Ghi chú nhắc nhở */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
              Ghi chú nhắc nhở
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Hẹn CLB gửi ảnh, Kiểm tra brief poster..."
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#F5DDE5] pt-3">
            {content.reminder_at || content.deadline_at || content.priority !== 'normal' ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleClearReminder}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Tắt nhắc</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs font-semibold text-[#7A636E]"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>Lưu nhắc hẹn</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
