'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FolderKanban,
  RefreshCw,
} from 'lucide-react';
import type { Content, GoldenSlot } from '@/lib/db';
import {
  getTodayInVietnam,
  isValidDateString,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
  type DashboardResponse,
} from '@/lib/bdu-rules';
import { usePersistedDraft } from '@/lib/use-persisted-draft';
import { DailyQuotaBanner } from './DailyQuotaBanner';
import { GoldenSlotsGrid } from './GoldenSlotsGrid';
import { TetCampaignCard } from './TetCampaignCard';
import { TakenoteSection } from './TakenoteSection';
import { QuickCreateModal } from './QuickCreateModal';
import { PipelineStepper } from './PipelineStepper';
import { UrgentQueueWidget } from './UrgentQueueWidget';
import { emitRemindersUpdated, ReminderModal } from './ReminderModal';

interface DashboardClientProps {
  initialDate?: string;
}

interface DashboardDraft extends Record<string, unknown> {
  selectedDate: string;
}

const DASHBOARD_DRAFT_KEY = 'hangtr_draft_dashboard_v1';

export function DashboardClient({ initialDate }: DashboardClientProps) {
  const defaultDate = initialDate || getTodayInVietnam();
  const {
    value: dashDraft,
    updateDraft: updateDashDraft,
    hydrated: dateHydrated,
  } = usePersistedDraft<DashboardDraft>(
    DASHBOARD_DRAFT_KEY,
    { selectedDate: defaultDate },
    { debounceMs: 200 }
  );

  const selectedDate = isValidDateString(dashDraft.selectedDate)
    ? dashDraft.selectedDate
    : defaultDate;

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalSlot, setModalSlot] = useState<GoldenSlot | null>('10:00');
  const [modalTitle, setModalTitle] = useState<string>('');
  const [reminderTarget, setReminderTarget] = useState<Content | null>(null);

  const fetchDashboard = useCallback(async (dateToLoad: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard?date=${encodeURIComponent(dateToLoad)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Không thể tải dữ liệu Dashboard.');
        setData(null);
        return;
      }
      setData(json as DashboardResponse);
    } catch {
      setError('Không thể kết nối tới API Dashboard.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!dateHydrated) return;
    fetchDashboard(selectedDate);
  }, [selectedDate, dateHydrated, fetchDashboard]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  function openQuickCreate(slot: GoldenSlot | null = '10:00', prefillTitle = '') {
    setModalSlot(slot);
    setModalTitle(prefillTitle);
    setModalOpen(true);
  }

  async function handleQuickAssignExisting(item: Content, slot: GoldenSlot) {
    try {
      const res = await fetch(`/api/contents/${String(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduled_date: selectedDate,
          scheduled_slot: slot,
          status: 'scheduled',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Không thể gán bài vào khung giờ vàng.');
        return;
      }
      await fetchDashboard(selectedDate);
      emitRemindersUpdated();
      setToast(`Đã gán bài "${item.title}" vào slot ${slot} (${selectedDate}).`);
    } catch {
      setError('Lỗi kết nối khi gán bài vào khung giờ.');
    }
  }

  return (
    <div className="space-y-5">
      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-2.5 text-xs font-medium text-[#1E7A45] shadow-sm"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold underline"
          >
            Đóng
          </button>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF]" />
          <div className="h-16 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/50" />
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF]"
              />
            ))}
          </div>
        </div>
      ) : null}

      {!loading && error ? (
        <section className="rounded-3xl border border-red-200 bg-[#FFFFFF] p-5 shadow-soft">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#2D2328]">Lỗi tải dữ liệu</h2>
                <p className="mt-0.5 text-xs text-[#7A636E]">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchDashboard(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D96592]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử lại</span>
            </button>
          </div>
        </section>
      ) : null}

      {data ? (
        <>
          <DailyQuotaBanner
            selectedDate={data.date}
            today={data.today}
            quota={data.quota}
            storyCount={data.storyCount}
            onDateChange={(nextDate) => updateDashDraft({ selectedDate: nextDate })}
            onQuickCreate={() => openQuickCreate('10:00')}
          />

          <PipelineStepper counts={data.statusCounts} />

          <UrgentQueueWidget
            selectedDate={data.date}
            onAssignSlot={handleQuickAssignExisting}
            onEditReminder={(item) => setReminderTarget(item)}
          />

          <TetCampaignCard
            campaign={data.tetCampaign}
            onStatusUpdated={async (msg) => {
              await fetchDashboard(selectedDate);
              if (msg) setToast(msg);
            }}
            onCreateFallback={() =>
              openQuickCreate('10:00', 'Kế hoạch Đợt 1/1: Lì xì đầu năm mới')
            }
          />

          <GoldenSlotsGrid
            slots={data.goldenSlots}
            availableItems={data.takenotes.filter(
              (c) => c.status === 'idea' || c.status === 'editing' || c.status === 'design'
            )}
            onAssignSlot={(slot) => openQuickCreate(slot)}
            onQuickAssignExisting={handleQuickAssignExisting}
          />

          {/* Khu vực Takenote vận hành trực tiếp */}
          <TakenoteSection
            items={data.takenotes}
            selectedDate={data.date}
            onOpenReminder={(item) => setReminderTarget(item)}
            onRefresh={async (msg) => {
              await fetchDashboard(selectedDate);
              emitRemindersUpdated();
              if (msg) setToast(msg);
            }}
          />

          {/* Thống kê gọn Kanban + Số Khoa */}
          <section className="grid grid-cols-1 gap-3.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft lg:col-span-3">
              <div className="mb-3 flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-[#E87AA4]" />
                <h2 className="text-sm font-bold text-[#2D2328]">
                  Tiến độ ({data.totalContents})
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {STATUS_ORDER.map((status) => (
                  <div
                    key={status}
                    className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2.5 text-center"
                  >
                    <p className="text-lg font-bold text-[#2D2328]">
                      {data.statusCounts[status]}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        STATUS_BADGE_CLASSES[status]
                      }`}
                    >
                      {STATUS_LABELS[status]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#E87AA4]" />
                <h2 className="text-sm font-bold text-[#2D2328]">Fanpage Khoa</h2>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-[#2D2328]">{data.facultyCount}</span>
                <span className="text-xs text-[#7A636E]">đơn vị</span>
              </div>
            </div>
          </section>

          <QuickCreateModal
            open={modalOpen}
            defaultDate={data.date}
            defaultSlot={modalSlot}
            defaultTitle={modalTitle}
            currentDatePostCount={data.quota.activePostCount}
            currentDashboardDate={data.date}
            onClose={() => setModalOpen(false)}
            onCreated={async (msg) => {
              await fetchDashboard(selectedDate);
              emitRemindersUpdated();
              if (msg) setToast(msg);
            }}
          />

          <ReminderModal
            open={Boolean(reminderTarget)}
            content={reminderTarget}
            onClose={() => setReminderTarget(null)}
            onSaved={async (msg) => {
              await fetchDashboard(selectedDate);
              setToast(msg);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
