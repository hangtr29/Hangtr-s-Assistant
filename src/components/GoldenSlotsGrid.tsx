'use client';

import { Clock, ExternalLink, Plus, FileText, Sparkles } from 'lucide-react';
import type { GoldenSlot } from '@/lib/db';
import {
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
      <h2 className="text-base font-bold text-[#2D2328]">Khung giờ vàng</h2>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {slots.map((slotData) => (
          <div
            key={slotData.slot}
            className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft transition hover:border-[#E87AA4]/60"
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-3">
                <span className="inline-flex items-center gap-1 rounded-xl bg-[#FCEAF0] px-2.5 py-1 text-sm font-bold text-[#B83B6E]">
                  <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
                  {slotData.slot}
                </span>

                {!slotData.isEmpty ? (
                  <span className="rounded-full bg-[#E9F8EF] px-2 py-0.5 text-[11px] font-medium text-[#1E7A45] ring-1 ring-[#C5EBD5]">
                    {slotData.items.length} bài
                  </span>
                ) : null}
              </div>

              {!slotData.isEmpty ? (
                <div className="mb-3 space-y-2">
                  {slotData.items.map((item) => {
                    const isStory = item.type === 'story';
                    return (
                      <article
                        key={String(item.id)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA]/80 p-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              isStory
                                ? 'bg-[#FCEAF0] text-[#B83B6E]'
                                : 'bg-[#2D2328] text-white'
                            }`}
                          >
                            {isStory ? (
                              <Sparkles className="h-2.5 w-2.5" />
                            ) : (
                              <FileText className="h-2.5 w-2.5" />
                            )}
                            {isStory ? 'Story' : 'Post'}
                          </span>

                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                              STATUS_BADGE_CLASSES[item.status]
                            }`}
                          >
                            {STATUS_LABELS[item.status]}
                          </span>
                        </div>

                        <h3 className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-[#2D2328]">
                          {item.title}
                        </h3>

                        {item.cta_url ? (
                          <a
                            href={item.cta_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-[#B83B6E] hover:underline"
                          >
                            <span>Xem thêm</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => onAssignSlot(slotData.slot)}
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition ${
                slotData.isEmpty
                  ? 'border-dashed border-[#F5DDE5] bg-[#FFF8FA] py-6 text-[#B83B6E] hover:border-[#E87AA4] hover:bg-[#FCEAF0]'
                  : 'border-[#F5DDE5] bg-[#FFF8FA] py-2 text-[#B83B6E] hover:border-[#E87AA4] hover:bg-[#FCEAF0]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Gán bài</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
