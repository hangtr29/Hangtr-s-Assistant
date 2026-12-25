'use client';

import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  formatDateVietnamese,
  shiftDateString,
  type DailyPostQuotaResult,
} from '@/lib/bdu-rules';

interface DailyQuotaBannerProps {
  selectedDate: string;
  today: string;
  quota: DailyPostQuotaResult;
  storyCount: number;
  onDateChange: (nextDate: string) => void;
  onQuickCreate: () => void;
}

export function DailyQuotaBanner({
  selectedDate,
  today,
  quota,
  storyCount,
  onDateChange,
  onQuickCreate,
}: DailyQuotaBannerProps) {
  const isToday = selectedDate === today;

  const progressColor =
    quota.level === 'exceeded'
      ? 'bg-red-500'
      : quota.level === 'warning'
        ? 'bg-amber-500'
        : 'bg-[#E87AA4]';

  return (
    <section className="rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-soft">
      <div className="flex flex-col gap-3 border-b border-[#F5DDE5] pb-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-lg font-bold capitalize text-[#2D2328] sm:text-xl">
          {formatDateVietnamese(selectedDate)}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
            <button
              type="button"
              onClick={() => onDateChange(shiftDateString(selectedDate, -1))}
              aria-label="Ngày trước"
              className="rounded-lg p-1.5 text-[#7A636E] transition hover:bg-[#FCEAF0] hover:text-[#2D2328]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <label className="relative flex items-center gap-1.5 px-2 text-sm font-medium text-[#2D2328]">
              <Calendar className="h-4 w-4 text-[#E87AA4]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onDateChange(e.target.value);
                }}
                className="cursor-pointer bg-transparent text-sm font-medium text-[#2D2328] focus:outline-none"
                aria-label="Chọn ngày xem lịch"
              />
            </label>

            <button
              type="button"
              onClick={() => onDateChange(shiftDateString(selectedDate, 1))}
              aria-label="Ngày sau"
              className="rounded-lg p-1.5 text-[#7A636E] transition hover:bg-[#FCEAF0] hover:text-[#2D2328]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isToday ? (
            <button
              type="button"
              onClick={() => onDateChange(today)}
              className="rounded-xl border border-[#F5DDE5] bg-[#FCEAF0] px-3 py-2 text-xs font-semibold text-[#B83B6E] transition hover:bg-[#F7DCE6]"
            >
              Hôm nay
            </button>
          ) : null}

          <button
            type="button"
            onClick={onQuickCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592]"
          >
            + Lên lịch nhanh
          </button>
        </div>
      </div>

      {/* Bộ đếm gọn: Post & Story */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA]/60 p-4 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-2xl font-bold ${
                    quota.level === 'exceeded'
                      ? 'text-red-600'
                      : quota.level === 'warning'
                        ? 'text-amber-600'
                        : 'text-[#2D2328]'
                  }`}
                >
                  {quota.activePostCount} / {quota.maxPosts}
                </span>
                <span className="text-sm font-semibold text-[#7A636E]">Post</span>
                {quota.ideaPostCount > 0 ? (
                  <span className="ml-1 text-xs text-[#7A636E]">
                    (+{quota.ideaPostCount} nháp)
                  </span>
                ) : null}
              </div>
            </div>

            {quota.level === 'exceeded' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                <XCircle className="h-3.5 w-3.5" />
                Vượt ngưỡng
              </span>
            ) : quota.level === 'warning' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                Đã đủ 3/3
              </span>
            ) : null}
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F5DDE5]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressColor}`}
              style={{ width: `${quota.percentage}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/45 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#2D2328]">{storyCount}</span>
              <span className="text-sm font-semibold text-[#7A636E]">Story</span>
            </div>
          </div>
          <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-medium text-[#B83B6E] ring-1 ring-[#F5DDE5]">
            Không giới hạn
          </span>
        </div>
      </div>
    </section>
  );
}
