'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const TET_STORAGE_KEY = 'hangtr_tet_effect_enabled_v1';
const THEME_STORAGE_KEY = 'hangtr_color_theme_v1';

interface TetParticle {
  id: number;
  kind: 'peach' | 'apricot' | 'petal' | 'sparkle';
  left: number; // %
  size: number; // px
  duration: number; // s
  delay: number; // s
  opacity: number;
  reverse: boolean;
}

// Hạt hoa Tết mờ nhẹ, thanh thoát như bông tuyết trong Order Desk (không che chữ)
const PARTICLES: readonly TetParticle[] = [
  { id: 1, kind: 'peach', left: 5, size: 14, duration: 16, delay: -2, opacity: 0.28, reverse: false },
  { id: 2, kind: 'apricot', left: 12, size: 13, duration: 19, delay: -9, opacity: 0.3, reverse: true },
  { id: 3, kind: 'petal', left: 19, size: 10, duration: 14, delay: -5, opacity: 0.24, reverse: false },
  { id: 4, kind: 'sparkle', left: 26, size: 6, duration: 20, delay: -12, opacity: 0.28, reverse: true },
  { id: 5, kind: 'peach', left: 33, size: 13, duration: 17, delay: -3, opacity: 0.26, reverse: false },
  { id: 6, kind: 'petal', left: 40, size: 9, duration: 15, delay: -11, opacity: 0.22, reverse: true },
  { id: 7, kind: 'apricot', left: 47, size: 14, duration: 18, delay: -7, opacity: 0.3, reverse: false },
  { id: 8, kind: 'sparkle', left: 54, size: 6, duration: 22, delay: -1, opacity: 0.25, reverse: true },
  { id: 9, kind: 'peach', left: 61, size: 12, duration: 16, delay: -14, opacity: 0.26, reverse: false },
  { id: 10, kind: 'petal', left: 68, size: 10, duration: 13, delay: -6, opacity: 0.24, reverse: true },
  { id: 11, kind: 'apricot', left: 75, size: 13, duration: 19, delay: -10, opacity: 0.28, reverse: false },
  { id: 12, kind: 'sparkle', left: 82, size: 7, duration: 17, delay: -4, opacity: 0.26, reverse: true },
  { id: 13, kind: 'peach', left: 89, size: 14, duration: 20, delay: -13, opacity: 0.28, reverse: false },
  { id: 14, kind: 'petal', left: 95, size: 10, duration: 15, delay: -8, opacity: 0.22, reverse: true },
  { id: 15, kind: 'apricot', left: 23, size: 11, duration: 18, delay: -15, opacity: 0.25, reverse: false },
  { id: 16, kind: 'peach', left: 71, size: 12, duration: 16, delay: -9, opacity: 0.26, reverse: true },
] as const;

function BlossomSvg({
  petalColor,
  centerColor,
  size,
}: {
  petalColor: string;
  centerColor: string;
  size: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="6.2" r="4.1" fill={petalColor} />
      <circle cx="17.5" cy="10.2" r="4.1" fill={petalColor} />
      <circle cx="15.4" cy="16.6" r="4.1" fill={petalColor} />
      <circle cx="8.6" cy="16.6" r="4.1" fill={petalColor} />
      <circle cx="6.5" cy="10.2" r="4.1" fill={petalColor} />
      <circle cx="12" cy="12" r="2.6" fill={centerColor} />
    </svg>
  );
}

function PetalSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1C11.5 3.5 13 7.5 11 11.5C9.8 13.8 8.6 15 8 15C7.4 15 6.2 13.8 5 11.5C3 7.5 4.5 3.5 8 1Z"
        fill="#F497B6"
      />
    </svg>
  );
}

function SparkleSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M6 0L7.4 4.6L12 6L7.4 7.4L6 12L4.6 7.4L0 6L4.6 4.6L6 0Z"
        fill="#F5C542"
      />
    </svg>
  );
}

export function TetAtmosphere() {
  const [enabled, setEnabled] = useState(true);
  const [isDark, setIsDark] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const savedTet = window.localStorage.getItem(TET_STORAGE_KEY);
      if (savedTet === 'false') {
        setEnabled(false);
      }

      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const nextDark = savedTheme !== 'light';
      setIsDark(nextDark);
      document.documentElement.classList.toggle('theme-dark', nextDark);
    } catch {
      // Ignore storage error
    }
    setMounted(true);
  }, []);

  function handleToggleTet() {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(TET_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  function handleToggleTheme() {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('theme-dark', next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  return (
    <>
      {/* Lớp cánh hoa đào + hoa mai mờ nhẹ (không cản thao tác, không che chữ) */}
      {mounted && enabled ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
        >
          {PARTICLES.map((p) => (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                top: 0,
                left: `${p.left}%`,
                opacity: p.opacity,
                animation: `${p.reverse ? 'tet-fall-reverse' : 'tet-fall'} ${p.duration}s linear ${p.delay}s infinite`,
                willChange: 'transform',
              }}
            >
              {p.kind === 'peach' ? (
                <BlossomSvg petalColor="#F497B6" centerColor="#FDE08D" size={p.size} />
              ) : p.kind === 'apricot' ? (
                <BlossomSvg petalColor="#F2C14E" centerColor="#D97757" size={p.size} />
              ) : p.kind === 'petal' ? (
                <PetalSvg size={p.size} />
              ) : (
                <SparkleSvg size={p.size} />
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* Cụm 2 nút tròn nhỏ góc dưới phải: Đổi giao diện Trầm/Sáng + Bật/Tắt hoa Tết */}
      <div className="fixed right-5 bottom-5 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện trầm dịu mắt'}
          title={isDark ? 'Đang ở chế độ Trầm dịu mắt — Bấm chuyển Sáng' : 'Đang ở chế độ Sáng — Bấm chuyển Trầm'}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F5DDE5] bg-[#FFFFFF]/90 text-[#7A636E] shadow-md transition hover:scale-105 hover:text-[#E87AA4] active:scale-95"
        >
          {isDark ? <Sun className="h-4 w-4 text-[#F2C14E]" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={handleToggleTet}
          aria-pressed={enabled}
          aria-label={enabled ? 'Tắt hiệu ứng hoa Tết' : 'Bật hiệu ứng hoa Tết'}
          title={enabled ? 'Đang bật hoa Tết mờ — Bấm để tắt' : 'Đang tắt hoa Tết — Bấm để bật'}
          className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition-all duration-200 hover:scale-105 active:scale-95 ${
            enabled
              ? 'border-[#F5C6D7] bg-[#FFFFFF]/90 hover:border-[#E87AA4]'
              : 'border-[#E5DCE0] bg-[#FFFFFF]/80 opacity-65 grayscale hover:opacity-100'
          }`}
        >
          <BlossomSvg
            petalColor={enabled ? '#F2C14E' : '#8A827C'}
            centerColor={enabled ? '#E87AA4' : '#B5ADA7'}
            size={20}
          />
        </button>
      </div>
    </>
  );
}
