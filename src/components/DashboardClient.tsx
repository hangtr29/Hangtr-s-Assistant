'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FolderKanban,
  RefreshCw,
} from 'lucide-react';
import type { GoldenSlot } from '@/lib/db';
import {
  getTodayInVietnam,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
  type DashboardResponse,
} from '@/lib/bdu-rules';
import { DailyQuotaBanner } from './DailyQuotaBanner';
import { GoldenSlotsGrid } from './GoldenSlotsGrid';
import { TetCampaignCard } from './TetCampaignCard';
import { QuickCreateModal } from './QuickCreateModal';

interface DashboardClientProps {
  initialDate?: string;
}

export function DashboardClient({ initialDate }: DashboardClientProps) {
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate || getTodayInVietnam()
  );
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalSlot, setModalSlot] = useState<GoldenSlot | null>('10:00');
  const [modalTitle, setModalTitle] = useState<string>('');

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
      setError('Không thể kết nối tới API Dashboard. Vui lòng kiểm tra kết nối mạng hoặc biến môi trường.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(selectedDate);
  }, [selectedDate, fetchDashboard]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  function openQuickCreate(slot: GoldenSlot | null = '10:00', prefillTitle = '') {
    setModalSlot(slot);
    setModalTitle(prefillTitle);
    setModalOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Toast phản hồi */}
      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-3 text-xs font-medium text-[#1E7A45] shadow-sm"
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

      {/* Loading skeleton */}
      {loading && !data ? (
        <div className="space-y-5">
          <div className="h-48 animate-pulse rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF]" />
          <div className="h-28 animate-pulse rounded-3xl border border-[#F5DDE5] bg-[#FCEAF0]/50" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF]"
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* Error state */}
      {!loading && error ? (
        <section className="rounded-3xl border border-red-200 bg-[#FFFFFF] p-6 shadow-soft">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#2D2328]">
                  Không thể tải dữ liệu Dashboard
                </h2>
                <p className="mt-1 text-sm text-[#7A636E]">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchDashboard(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D96592]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử tải lại</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Nội dung chính */}
      {data ? (
        <>
          <DailyQuotaBanner
            selectedDate={data.date}
            today={data.today}
            quota={data.quota}
            storyCount={data.storyCount}
            onDateChange={(nextDate) => setSelectedDate(nextDate)}
            onQuickCreate={() => openQuickCreate('10:00')}
          />

          <TetCampaignCard
            campaign={data.tetCampaign}
            onStatusUpdated={async () => {
              await fetchDashboard(selectedDate);
              setToast('Đã chuyển Kế hoạch Đợt 1/1 sang trạng thái Đang biên tập.');
            }}
            onCreateFallback={() =>
              openQuickCreate('10:00', 'Kế hoạch Đợt 1/1: Lì xì đầu năm mới')
            }
          />

          <GoldenSlotsGrid
            slots={data.goldenSlots}
            onAssignSlot={(slot) => openQuickCreate(slot)}
          />

          {/* Bài có ngày đăng nhưng chưa gắn khung giờ vàng */}
          {data.unslottedItems.length > 0 ? (
            <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
              <h3 className="text-sm font-bold text-[#2D2328]">
                Nội dung trong ngày chưa gắn khung giờ ({data.unslottedItems.length})
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.unslottedItems.map((item) => (
                  <div
                    key={String(item.id)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#2D2328]">{item.title}</p>
                      <p className="text-[11px] text-[#7A636E]">
                        {item.type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        STATUS_BADGE_CLASSES[item.status]
                      }`}
                    >
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Thống kê nhanh Kanban 5 cột + Sổ tay Khoa */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-soft lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
                    <FolderKanban className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#2D2328]">
                      Tổng quan tiến độ nội dung (Kanban)
                    </h2>
                    <p className="text-xs text-[#7A636E]">
                      Tổng cộng {data.totalContents} mục trong kho nội dung
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {STATUS_ORDER.map((status) => (
                  <div
                    key={status}
                    className="rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-center"
                  >
                    <p className="text-xl font-bold text-[#2D2328]">
                      {data.statusCounts[status]}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        STATUS_BADGE_CLASSES[status]
                      }`}
                    >
                      {STATUS_LABELS[status]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-soft">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#2D2328]">Fanpage Khoa trực thuộc</h2>
                  <p className="text-xs text-[#7A636E]">Nguồn khai thác Phương thức 2</p>
                </div>
              </div>

              <div className="my-4 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-[#2D2328]">{data.facultyCount}</span>
                <span className="text-xs text-[#7A636E]">Khoa / Đơn vị đang theo dõi</span>
              </div>

              <p className="text-xs leading-relaxed text-[#7A636E]">
                Quản lý danh sách Fanpage, đầu mối liên hệ và lịch rà soát hằng ngày tại{' '}
                <strong className="text-[#B83B6E]">Mục 4</strong>.
              </p>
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
              if (msg) setToast(msg);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
