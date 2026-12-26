'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Sparkles,
  CalendarDays,
  Building2,
  BarChart3,
  Menu,
  X,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Vận hành',
    items: [
      { href: '/', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/ai-studio', label: 'AI Studio', icon: Sparkles },
      { href: '/schedule', label: 'Takenote & Lịch', icon: CalendarDays },
    ],
  },
  {
    title: 'Tài nguyên',
    items: [
      { href: '/faculties', label: 'Fanpage Khoa', icon: Building2 },
      { href: '/style-metrics', label: 'Văn phong & Hiệu quả', icon: BarChart3 },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const adminProfileCard = (
    <div className="mx-3 mt-3 rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E87AA4]/60 bg-[#FCEAF0] text-xs font-bold text-[#B83B6E]">
          H
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-[#2D2328]">Trần Thị Ngọc Hằng</p>
          <span className="mt-0.5 inline-block rounded-full border border-[#F5DDE5] bg-[#FFFFFF] px-2 py-0.5 text-[10px] font-medium text-[#7A636E]">
            Admin Fanpage BDU
          </span>
        </div>
      </div>
    </div>
  );

  const navList = (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4" aria-label="Điều hướng chính">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-medium text-[#7A636E]">{group.title}</p>
          {group.items.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#B83B6E] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[#E87AA4]'
                    : 'text-[#7A636E] hover:bg-[#FFF1F6] hover:text-[#2D2328]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#E87AA4]' : 'text-[#9B7F8D] group-hover:text-[#E87AA4]'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const ruleBox = (
    <div className="p-3">
      <div className="rounded-2xl border border-dashed border-[#F5DDE5] bg-[#FFF8FA]/60 px-3 py-2.5 text-[11px] leading-relaxed text-[#7A636E]">
        Quy chuẩn Fanpage BDU: Tối đa <strong className="text-[#2D2328]">3 Post/ngày</strong> · 4
        khung giờ vàng 10h, 14h, 16h, 19h.
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#F5DDE5] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bdu-logo.jpg"
            alt="Logo Đại học Bình Dương"
            className="h-8 w-8 rounded-full bg-white object-cover ring-1 ring-[#F5DDE5]"
          />
          <span className="text-sm font-bold text-[#2D2328]">Hangtr&apos;s Assistant</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Mở menu điều hướng"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] text-[#2D2328]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-3 left-3 flex w-64 flex-col rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] shadow-xl">
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/bdu-logo.jpg"
                  alt="Logo Đại học Bình Dương"
                  className="h-9 w-9 rounded-full bg-white object-cover ring-1 ring-[#F5DDE5]"
                />
                <div>
                  <p className="text-xs font-bold tracking-wide text-[#2D2328] uppercase">
                    Hangtr&apos;s Assistant
                  </p>
                  <p className="text-[10px] tracking-wider text-[#7A636E] uppercase">
                    Fanpage · BDU
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className="rounded-lg p-1.5 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {adminProfileCard}
            {navList}
            {ruleBox}
          </aside>
        </div>
      ) : null}

      {/* Desktop Floating Framed Sidebar (đóng khung nổi bo tròn 4 góc giống Order Desk BDU) */}
      <aside className="hidden lg:fixed lg:inset-y-3 lg:left-3 lg:z-20 lg:flex lg:w-[248px] lg:flex-col lg:rounded-3xl lg:border lg:border-[#F5DDE5] lg:bg-[#FFFFFF] lg:shadow-soft">
        <div className="px-4 pt-4 pb-1">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bdu-logo.jpg"
              alt="Logo Đại học Bình Dương"
              className="h-10 w-10 shrink-0 rounded-full bg-white object-cover ring-1 ring-[#F5DDE5]"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold leading-snug tracking-wide text-[#2D2328] uppercase">
                Hangtr&apos;s Assistant
              </p>
              <p className="mt-0.5 truncate text-[10px] font-medium tracking-wider text-[#7A636E] uppercase">
                Fanpage · BDU
              </p>
            </div>
          </Link>
        </div>
        {adminProfileCard}
        {navList}
        {ruleBox}
      </aside>
    </>
  );
}
