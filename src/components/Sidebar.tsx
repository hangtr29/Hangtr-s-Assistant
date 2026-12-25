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
  Clock,
  HeartHandshake,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Dashboard tổng quan',
    icon: LayoutDashboard,
  },
  {
    href: '/ai-studio',
    label: 'AI Studio biên tập',
    badge: 'Mục 2',
    icon: Sparkles,
  },
  {
    href: '/schedule',
    label: 'Takenote & Lịch đăng',
    badge: 'Mục 3',
    icon: CalendarDays,
  },
  {
    href: '/faculties',
    label: 'Fanpage Khoa & Đầu mối',
    badge: 'Mục 4',
    icon: Building2,
  },
  {
    href: '/style-metrics',
    label: 'Văn phong & Hiệu quả',
    badge: 'Mục 5',
    icon: BarChart3,
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navList = (
    <nav className="flex flex-1 flex-col gap-1.5 px-3 py-4" aria-label="Điều hướng chính">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-[#FCEAF0] text-[#B83B6E] shadow-sm ring-1 ring-[#F5DDE5]'
                : 'text-[#7A636E] hover:bg-[#FFF1F6] hover:text-[#2D2328]'
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#E87AA4]' : 'text-[#9B7F8D] group-hover:text-[#E87AA4]'
                }`}
              />
              <span>{item.label}</span>
            </span>
            {item.badge && !isActive ? (
              <span className="rounded-full bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-medium text-[#9B7F8D] ring-1 ring-[#F5DDE5]">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const ruleCard = (
    <div className="mx-3 mb-4 rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3.5 text-xs text-[#7A636E]">
      <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#2D2328]">
        <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
        <span>Quy định Fanpage BDU</span>
      </div>
      <ul className="space-y-1 leading-relaxed">
        <li>• Giờ vàng: 10:00 · 14:00 · 16:00 · 19:00</li>
        <li>• Post: tối đa 3 bài/ngày</li>
        <li>• Story: không giới hạn</li>
      </ul>
    </div>
  );

  return (
    <>
      {/* Thanh đầu trang cho Mobile */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#F5DDE5] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-[#2D2328]">
              Hangtr&apos;s Assistant
            </p>
            <p className="text-[11px] text-[#7A636E]">Fanpage ĐH Bình Dương</p>
          </div>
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
            className="fixed inset-0 bg-[#2D2328]/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-[#F5DDE5] bg-[#FFFFFF] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F5DDE5] px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
                  <HeartHandshake className="h-5 w-5" />
                </div>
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
            {ruleCard}
          </aside>
        </div>
      ) : null}

      {/* Sidebar cố định cho Desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#F5DDE5] lg:bg-[#FFFFFF]">
        <div className="border-b border-[#F5DDE5] px-5 py-5">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-[#2D2328]">
                Hangtr&apos;s Assistant
              </p>
              <p className="mt-0.5 text-xs text-[#7A636E]">Fanpage ĐH Bình Dương</p>
            </div>
          </Link>
        </div>
        {navList}
        {ruleCard}
      </aside>
    </>
  );
}
