'use client';

import { ChevronRight } from 'lucide-react';
import type { ContentStatus } from '@/lib/db';

const PIPELINE_STAGES: Array<{
  status: ContentStatus;
  label: string;
}> = [
  { status: 'idea', label: 'Ý tưởng / Note' },
  { status: 'editing', label: 'Biên tập AI' },
  { status: 'design', label: 'Thiết kế Poster' },
  { status: 'scheduled', label: 'Lên lịch (Giờ vàng)' },
  { status: 'published', label: 'Đã đăng' },
];

interface PipelineStepperProps {
  activeStatus?: ContentStatus;
  counts?: Partial<Record<ContentStatus, number>>;
  onSelectStage?: (status: ContentStatus) => void;
}

export function PipelineStepper({
  activeStatus,
  counts,
  onSelectStage,
}: PipelineStepperProps) {
  const activeIdx = activeStatus
    ? PIPELINE_STAGES.findIndex((s) => s.status === activeStatus)
    : -1;

  return (
    <nav
      aria-label="Tiến độ luồng nội dung"
      className="overflow-x-auto rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-2.5 shadow-soft"
    >
      <ol className="flex min-w-max items-center justify-between gap-1.5">
        {PIPELINE_STAGES.map((stage, idx) => {
          const isCurrent = stage.status === activeStatus;
          const isPassed = activeIdx !== -1 && idx < activeIdx;
          const count = counts?.[stage.status];
          const InteractiveTag = onSelectStage ? 'button' : 'div';

          return (
            <li key={stage.status} className="flex items-center gap-1.5">
              <InteractiveTag
                type={onSelectStage ? 'button' : undefined}
                onClick={onSelectStage ? () => onSelectStage(stage.status) : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  isCurrent
                    ? 'bg-[#E87AA4] text-white shadow-sm'
                    : isPassed
                      ? 'bg-[#FCEAF0] text-[#B83B6E]'
                      : 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5]'
                } ${onSelectStage ? 'cursor-pointer hover:opacity-90' : ''}`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-white/25 text-white'
                      : isPassed
                        ? 'bg-[#E87AA4] text-white'
                        : 'bg-[#F5DDE5] text-[#7A636E]'
                  }`}
                >
                  {idx + 1}
                </span>
                <span>{stage.label}</span>
                {typeof count === 'number' ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isCurrent
                        ? 'bg-white/25 text-white'
                        : 'bg-white text-[#B83B6E] ring-1 ring-[#F5DDE5]'
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </InteractiveTag>

              {idx < PIPELINE_STAGES.length - 1 ? (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#D8B9C6]" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
