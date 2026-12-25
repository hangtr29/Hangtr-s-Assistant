'use client';

import { Clock, ExternalLink, Plus, FileText, Sparkles } from 'lucide-react';
import type { GoldenSlot } from '@/lib/db';
import {
  GOLDEN_SLOT_DESCRIPTIONS,
  METHOD_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type GoldenSlotSummary,
} from '@/lib/bdu-rules';

interface GoldenSlotsGridProps {
  slots: GoldenSlotSummary[];
  onAssignSlot: (slot: GoldenSlot) => void;
}

export function GoldenSlotsGrid({ slots, onAssignSlot }: GoldenSlotsGridProps) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#2D2328]">4 Khung giờ vàng đăng bài</h2>
          <p className="text-xs text-[#7A636E]">
            Bấm &ldquo;Gán nhanh&rdquo; để lên lịch Post hoặc Story trực tiếp vào khung giờ mong muốn.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {slots.map((slotData) => (
          <div
            key={slotData.slot}
            className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft transition hover:border-[#E87AA4]/60"
          >
            <div>
              {/* Header khung giờ */}
              <div className="flex items-center justify-between gap-2 border-b border-[#F5DDE5] pb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-[#FCEAF0] px-2.5 py-1 text-sm font-bold text-[#B83B6E]">
                    <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
                    {slotData.slot}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    slotData.isEmpty
                      ? 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5]'
                      : 'bg-[#E9F8EF] text-[#1E7A45] ring-1 ring-[#C5EBD5]'
                  }`}
                >
                  {slotData.isEmpty ? 'Trống' : `${slotData.items.length} nội dung`}
                </span>
              </div>

              <p className="mt-2 text-[11px] leading-relaxed text-[#7A636E]">
                {GOLDEN_SLOT_DESCRIPTIONS[slotData.slot]}
              </p>

              {/* Danh sách bài trong slot */}
              <div className="mt-3 space-y-2.5">
                {slotData.isEmpty ? (
                  <div className="rounded-xl border border-dashed border-[#F5DDE5] bg-[#FFF8FA] px-3 py-5 text-center">
                    <p className="text-xs font-medium text-[#7A636E]">
                      Chưa có bài trong khung {slotData.slot}
                    </p>
                  </div>
                ) : (
                  slotData.items.map((item) => {
                    const isStory = item.type === 'story';
                    return (
                      <article
                        key={String(item.id)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA]/70 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              isStory
                                ? 'bg-[#FCEAF0] text-[#B83B6E]'
                                : 'bg-[#2D2328] text-white'
                            }`}
                          >
                            {isStory ? (
                              <Sparkles className="h-3 w-3" />
                            ) : (
                              <FileText className="h-3 w-3" />
                            )}
                            {isStory ? 'Story' : 'Post'}
                          </span>

                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              STATUS_BADGE_CLASSES[item.status]
                            }`}
                          >
                            {STATUS_LABELS[item.status]}
                          </span>
                        </div>

                        <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-[#2D2328]">
                          {item.title}
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#7A636E]">
                          <span>{METHOD_LABELS[item.method]}</span>
                          {item.cta_url ? (
                            <a
                              href={item.cta_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-[#B83B6E] hover:underline"
                            >
                              <span>Xem thêm</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>

            {/* Nút gán nhanh */}
            <button
              type="button"
              onClick={() => onAssignSlot(slotData.slot)}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#B83B6E] transition hover:border-[#E87AA4] hover:bg-[#FCEAF0]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Gán nhanh vào {slotData.slot}</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
