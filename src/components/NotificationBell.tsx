'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, RefreshCw, X, Zap } from 'lucide-react';
import type { ReminderAlertItem, RemindersAlertsResponse } from '@/lib/bdu-rules';
import { emitRemindersUpdated, REMINDERS_UPDATED_EVENT } from './ReminderModal';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<ReminderAlertItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reminders/alerts', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as RemindersAlertsResponse;
      if (Array.isArray(data.alerts)) {
        setAlerts(data.alerts);
      }
    } catch {
      // Ignore background fetch errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 60000);
    const onUpdated = () => fetchAlerts();
    window.addEventListener(REMINDERS_UPDATED_EVENT, onUpdated);
    return () => {
      clearInterval(interval);
      window.removeEventListener(REMINDERS_UPDATED_EVENT, onUpdated);
    };
  }, [fetchAlerts]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const visibleAlerts = alerts.filter((a) => !dismissedIds.includes(a.id));

  async function handleDismiss(alert: ReminderAlertItem) {
    setDismissedIds((prev) => [...prev, alert.id]);
    if (alert.canDismissOnDb && alert.contentId) {
      try {
        await fetch(`/api/contents/${encodeURIComponent(alert.contentId)}/reminder`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dismissReminder: true }),
        });
        emitRemindersUpdated();
      } catch {
        // Ignore error
      }
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Thông báo nhắc hẹn"
        className="relative inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#2D2328] shadow-sm transition hover:bg-[#FCEAF0]"
      >
        <Bell className={`h-4 w-4 ${visibleAlerts.length > 0 ? 'text-[#E87AA4]' : 'text-[#7A636E]'}`} />
        <span className="hidden sm:inline">Nhắc hẹn</span>
        {visibleAlerts.length > 0 ? (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
            {visibleAlerts.length}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[340px] max-w-[92vw] overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] shadow-xl">
          <div className="flex items-center justify-between border-b border-[#F5DDE5] bg-[#FFF8FA] px-4 py-3">
            <div>
              <h3 className="text-xs font-bold text-[#2D2328]">
                Thông báo &amp; Nhắc hẹn ({visibleAlerts.length})
              </h3>
              <p className="text-[11px] text-[#7A636E]">
                Tự động quét giờ nhắc, hạn đăng &amp; slot trống
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={fetchAlerts}
                disabled={loading}
                title="Kiểm tra lại"
                className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-[400px] divide-y divide-[#F5DDE5] overflow-y-auto">
            {visibleAlerts.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#7A636E]">
                Hiện chưa có nhắc hẹn hay bài trễ hạn nào. Mọi thứ đang đúng tiến độ!
              </div>
            ) : (
              visibleAlerts.map((alert) => (
                <div key={alert.id} className="space-y-2 px-4 py-3 hover:bg-[#FFF8FA]/60">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        alert.kind === 'overdue'
                          ? 'bg-red-100 text-red-700'
                          : alert.kind === 'reminder_due'
                            ? 'bg-[#FCEAF0] text-[#B83B6E]'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {alert.badge}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[#2D2328]">{alert.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#7A636E]">
                      {alert.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    {alert.contentId ? (
                      <Link
                        href={`/ai-studio?id=${encodeURIComponent(alert.contentId)}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#D96592]"
                      >
                        <Zap className="h-3 w-3" />
                        <span>Xử lý ngay</span>
                      </Link>
                    ) : (
                      <Link
                        href="/"
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#D96592]"
                      >
                        <Zap className="h-3 w-3" />
                        <span>Gán bài ngay</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDismiss(alert)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-[11px] font-semibold text-[#7A636E] hover:bg-[#FCEAF0]"
                    >
                      <Check className="h-3 w-3" />
                      <span>{alert.canDismissOnDb ? 'Tắt nhắc' : 'Đã xem'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
