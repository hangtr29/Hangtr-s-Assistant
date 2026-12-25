'use client';

import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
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

  const alertBoxStyle =
    quota.level === 'exceeded'
      ? 'border-red-200 bg-red-50 text-red-800'
      : quota.level === 'warning'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E]';

  return (
    <section className="rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-soft sm:p-6">
      {/* Hàng trên: Bộ chọn ngày + nút tạo nhanh */}
      <div className="flex flex-col gap-4 border-b border-[#F5DDE5] pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E87AA4]">
            Lịch vận hành hằng ngày
          </p>
          <h1 className="mt-1 text-xl font-bold capitalize text-[#2D2328] sm:text-2xl">
            {formatDateVietnamese(selectedDate)}
          </h1>
        </div>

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
              Về hôm nay
            </button>
          ) : null}

          <button
            type="button"
            onClick={onQuickCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D96592]"
          >
            <span>+ Lên lịch nhanh</span>
          </button>
        </div>
      </div>

      {/* Hàng dưới: Bộ đếm Post (3/ngày) + Bộ đếm Story (không giới hạn) */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Cột 1-2: Hạn mức 3 Post/ngày */}
        <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA]/60 p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#2D2328]">
                  Bài viết (Post) trong ngày
                </p>
                <p className="text-xs text-[#7A636E]">
                  Quy định JD: tối đa {quota.maxPosts} bài/ngày
                  {quota.ideaPostCount > 0
                    ? ` · +${quota.ideaPostCount} ý tưởng nháp`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-1">
              <span
                className={`text-2xl font-bold ${
                  quota.level === 'exceeded'
                    ? 'text-red-600'
                    : quota.level === 'warning'
                      ? 'text-amber-600'
                      : 'text-[#2D2328]'
                }`}
              >
                {quota.activePostCount}
              </span>
              <span className="text-sm font-medium text-[#7A636E]">
                / {quota.maxPosts} Post
              </span>
            </div>
          </div>

          {/* Thanh tiến độ */}
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F5DDE5]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressColor}`}
              style={{ width: `${quota.percentage}%` }}
            />
          </div>

          {/* Thông báo trạng thái */}
          <div
            className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed ${alertBoxStyle}`}
          >
            {quota.level === 'exceeded' ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            ) : quota.level === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E87AA4]" />
            )}
            <span>{quota.message}</span>
          </div>
        </div>

        {/* Cột 3: Story không giới hạn */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/45 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
                <Sparkles className="h-4 w-4" />
              </div>
              <p className="text-sm font-semibold text-[#2D2328]">Tin (Story)</p>
            </div>
            <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5DDE5]">
              Không giới hạn
            </span>
          </div>

          <div className="my-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#2D2328]">{storyCount}</span>
            <span className="text-xs text-[#7A636E]">tin đã gán trong ngày</span>
          </div>

          <p className="text-xs leading-relaxed text-[#7A636E]">
            Hỗ trợ gắn nút <strong>&ldquo;Xem thêm&rdquo;</strong> dẫn về bài gốc Khoa hoặc{' '}
            <span className="font-medium text-[#B83B6E]">tuyensinh.bdu.edu.vn</span>.
          </p>
        </div>
      </div>
    </section>
  );
}
