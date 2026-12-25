'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Calendar, Flame, Loader2, Zap } from 'lucide-react';
import type { Content, GoldenSlot } from '@/lib/db';
import {
  GOLDEN_SLOTS,
  PRIORITY_BADGE_CLASSES,
  PRIORITY_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type RemindersAlertsResponse,
  type UrgentQueueItem,
} from '@/lib/bdu-rules';
import { REMINDERS_UPDATED_EVENT } from './ReminderModal';

interface UrgentQueueWidgetProps {
  selectedDate: string;
  onAssignSlot: (item: Content, slot: GoldenSlot) => Promise<void> | void;
  onEditReminder: (item: Content) => void;
}

export function UrgentQueueWidget({
  selectedDate,
  onAssignSlot,
  onEditReminder,
}: UrgentQueueWidgetProps) {
  const [queue, setQueue] = useState<UrgentQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [slotPickerId, setSlotPickerId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reminders/alerts', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as RemindersAlertsResponse;
      if (Array.isArray(data.urgentQueue)) {
        setQueue(data.urgentQueue);
      }
    } catch {
      // Ignore error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
    const onUpdated = () => loadQueue();
    window.addEventListener(REMINDERS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(REMINDERS_UPDATED_EVENT, onUpdated);
  }, [loadQueue]);

  async function handleSlotPick(item: Content, slot: GoldenSlot) {
    const key = String(item.id);
    setBusyId(key);
    try {
      await onAssignSlot(item, slot);
      setSlotPickerId(null);
      await loadQueue();
    } finally {
      setBusyId(null);
    }
  }

  if (!loading && queue.length === 0) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#2D2328]">
              Hàng chờ ưu tiên &amp; Nhắc lịch sắp đến ({queue.length})
            </h2>
            <p className="text-[11px] text-[#7A636E]">
              Xếp theo mức độ khẩn cấp: Trễ hạn / Đến hẹn → Sắp đến hạn (1–2 ngày) → Ưu tiên cao
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-14 animate-pulse rounded-xl bg-[#FFF8FA]" />
          <div className="h-14 animate-pulse rounded-xl bg-[#FFF8FA]" />
        </div>
      ) : (
        <div className="space-y-2">
          {queue.map(({ content, tier, countdownLabel, reason }) => {
            const key = String(content.id);
            const priority = content.priority ?? 'normal';
            const isSlotOpen = slotPickerId === key;
            const isBusy = busyId === key;

            const tierBorder =
              tier === 'critical'
                ? 'border-l-4 border-l-red-500 border-[#F5DDE5] bg-red-50/25'
                : tier === 'soon'
                  ? 'border-l-4 border-l-amber-500 border-[#F5DDE5] bg-amber-50/25'
                  : 'border-l-4 border-l-yellow-400 border-[#F5DDE5] bg-[#FFF8FA]';

            return (
              <div
                key={key}
                className={`rounded-xl border p-3 transition ${tierBorder}`}
              >
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          tier === 'critical'
                            ? 'bg-red-100 text-red-700'
                            : tier === 'soon'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {countdownLabel}
                      </span>

                      {priority !== 'normal' ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            PRIORITY_BADGE_CLASSES[priority]
                          }`}
                        >
                          {PRIORITY_LABELS[priority]}
                        </span>
                      ) : null}

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_BADGE_CLASSES[content.status]
                        }`}
                      >
                        {STATUS_LABELS[content.status]}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#2D2328]">{content.title}</h3>
                    <p className="text-xs text-[#7A636E]">{reason}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                    <Link
                      href={`/ai-studio?id=${encodeURIComponent(key)}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#E87AA4] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#D96592]"
                    >
                      <Zap className="h-3 w-3" />
                      <span>Biên tập AI</span>
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setSlotPickerId((prev) => (prev === key ? null : key))}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                    >
                      <Calendar className="h-3 w-3" />
                      <span>Gán slot</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onEditReminder(content)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                    >
                      <Bell className="h-3 w-3 text-[#E87AA4]" />
                      <span>Đổi nhắc hẹn</span>
                    </button>
                  </div>
                </div>

                {isSlotOpen ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F5DDE5] pt-2">
                    <span className="text-[11px] font-semibold text-[#2D2328]">
                      Gán vào ngày {selectedDate}:
                    </span>
                    {GOLDEN_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSlotPick(content, slot)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F5C6D7] bg-white px-2.5 py-1 text-[11px] font-bold text-[#B83B6E] hover:bg-[#E87AA4] hover:text-white"
                      >
                        {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                        <span>{slot}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
