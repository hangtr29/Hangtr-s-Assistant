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

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/ai-studio', label: 'AI Studio', icon: Sparkles },
  { href: '/schedule', label: 'Takenote & Lịch', icon: CalendarDays },
  { href: '/faculties', label: 'Fanpage Khoa', icon: Building2 },
  { href: '/style-metrics', label: 'Văn phong & Hiệu quả', icon: BarChart3 },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navList = (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Điều hướng chính">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-[#FCEAF0] text-[#B83B6E] ring-1 ring-[#F5DDE5] before:absolute before:top-2 before:bottom-2 before:left-1 before:w-0.5 before:rounded-full before:bg-[#E87AA4]'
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
    </nav>
  );

  const ruleLine = (
    <div className="border-t border-[#F5DDE5] px-4 py-3 text-center text-[11px] font-medium text-[#7A636E]">
      Post ≤ 3/ngày • 10h, 14h, 16h, 19h
    </div>
  );

  return (
    <>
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

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#2D2328]/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-64 flex-col border-r border-[#F5DDE5] bg-[#FFFFFF] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F5DDE5] px-4 py-4">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/bdu-logo.jpg"
                  alt="Logo Đại học Bình Dương"
                  className="h-8 w-8 rounded-full bg-white object-cover ring-1 ring-[#F5DDE5]"
                />
                <div>
                  <p className="text-sm font-bold text-[#2D2328]">Hangtr&apos;s Assistant</p>
                  <p className="text-[11px] text-[#7A636E]">Fanpage BDU</p>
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
            {navList}
            {ruleLine}
          </aside>
        </div>
      ) : null}

      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#F5DDE5] lg:bg-[#FFFFFF]">
        <div className="border-b border-[#F5DDE5] px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bdu-logo.jpg"
              alt="Logo Đại học Bình Dương"
              className="h-9 w-9 rounded-full bg-white object-cover ring-1 ring-[#F5DDE5]"
            />
            <div>
              <p className="text-sm font-bold leading-tight text-[#2D2328]">
                Hangtr&apos;s Assistant
              </p>
              <p className="mt-0.5 text-[11px] text-[#7A636E]">Fanpage BDU</p>
            </div>
          </Link>
        </div>
        {navList}
        {ruleLine}
      </aside>
    </>
  );
}
