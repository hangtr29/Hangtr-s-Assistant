import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';

interface UpcomingSectionProps {
  stepLabel: string;
  title: string;
  description: string;
  highlights: string[];
}

export function UpcomingSection({
  stepLabel,
  title,
  description,
  highlights,
}: UpcomingSectionProps) {
  return (
    <section className="rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-6 shadow-soft sm:p-8">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEAF0] px-3 py-1 text-xs font-semibold text-[#B83B6E]">
        <Sparkles className="h-3.5 w-3.5 text-[#E87AA4]" />
        <span>{stepLabel} · Sẵn sàng triển khai</span>
      </div>

      <h1 className="mt-3 text-2xl font-bold text-[#2D2328]">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#7A636E]">{description}</p>

      <ul className="mt-5 space-y-2 rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-4 text-sm text-[#2D2328]">
        {highlights.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E87AA4]" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D96592]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay về Dashboard tổng quan</span>
        </Link>
      </div>
    </section>
  );
}
