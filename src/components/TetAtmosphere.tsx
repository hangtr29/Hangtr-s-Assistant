'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'hangtr_tet_effect_enabled_v1';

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

// Danh sách hạt hoa Tết cố định (deterministic để không bị lệch hydration SSR/CSR)
const PARTICLES: readonly TetParticle[] = [
  { id: 1, kind: 'peach', left: 4, size: 16, duration: 15, delay: -2, opacity: 0.6, reverse: false },
  { id: 2, kind: 'apricot', left: 10, size: 14, duration: 18, delay: -9, opacity: 0.65, reverse: true },
  { id: 3, kind: 'petal', left: 16, size: 11, duration: 13, delay: -5, opacity: 0.5, reverse: false },
  { id: 4, kind: 'sparkle', left: 22, size: 7, duration: 19, delay: -12, opacity: 0.55, reverse: true },
  { id: 5, kind: 'peach', left: 28, size: 15, duration: 16, delay: -3, opacity: 0.55, reverse: false },
  { id: 6, kind: 'petal', left: 34, size: 10, duration: 14, delay: -11, opacity: 0.45, reverse: true },
  { id: 7, kind: 'apricot', left: 40, size: 16, duration: 17, delay: -7, opacity: 0.65, reverse: false },
  { id: 8, kind: 'sparkle', left: 46, size: 6, duration: 20, delay: -1, opacity: 0.5, reverse: true },
  { id: 9, kind: 'peach', left: 52, size: 13, duration: 15, delay: -14, opacity: 0.55, reverse: false },
  { id: 10, kind: 'petal', left: 58, size: 12, duration: 12, delay: -6, opacity: 0.5, reverse: true },
  { id: 11, kind: 'apricot', left: 64, size: 15, duration: 18, delay: -10, opacity: 0.6, reverse: false },
  { id: 12, kind: 'sparkle', left: 70, size: 7, duration: 16, delay: -4, opacity: 0.55, reverse: true },
  { id: 13, kind: 'peach', left: 75, size: 17, duration: 19, delay: -13, opacity: 0.6, reverse: false },
  { id: 14, kind: 'petal', left: 81, size: 11, duration: 14, delay: -8, opacity: 0.5, reverse: true },
  { id: 15, kind: 'apricot', left: 86, size: 14, duration: 16, delay: -2, opacity: 0.6, reverse: false },
  { id: 16, kind: 'peach', left: 92, size: 15, duration: 17, delay: -11, opacity: 0.55, reverse: true },
  { id: 17, kind: 'sparkle', left: 96, size: 6, duration: 21, delay: -6, opacity: 0.5, reverse: false },
  { id: 18, kind: 'petal', left: 19, size: 10, duration: 15, delay: -15, opacity: 0.45, reverse: false },
  { id: 19, kind: 'apricot', left: 49, size: 12, duration: 19, delay: -4, opacity: 0.55, reverse: true },
  { id: 20, kind: 'peach', left: 67, size: 13, duration: 14, delay: -9, opacity: 0.5, reverse: false },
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'false') {
        setEnabled(false);
      }
    } catch {
      // Ignore storage error
    }
    setMounted(true);
  }, []);

  function handleToggle() {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  return (
    <>
      {/* Lớp cánh hoa đào + hoa mai + bụi vàng rơi nhẹ (không chặn chuột) */}
      {mounted && enabled ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
        >
          {PARTICLES.map((p) => (
            <div
              key={p.id}
              className={p.reverse ? 'tet-particle-rev' : 'tet-particle'}
              style={{
                position: 'absolute',
                top: 0,
                left: `${p.left}%`,
                opacity: p.opacity,
                animationDuration: `${p.duration}s`,
                animationDelay: `${p.delay}s`,
              }}
            >
              {p.kind === 'peach' ? (
                <BlossomSvg petalColor="#F28BB2" centerColor="#FFD166" size={p.size} />
              ) : p.kind === 'apricot' ? (
                <BlossomSvg petalColor="#F9C74F" centerColor="#E07A5F" size={p.size} />
              ) : p.kind === 'petal' ? (
                <PetalSvg size={p.size} />
              ) : (
                <SparkleSvg size={p.size} />
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* Nút tròn nhỏ góc dưới phải để bật / tắt hiệu ứng Tết */}
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={enabled}
        aria-label={enabled ? 'Tắt hiệu ứng hoa Tết' : 'Bật hiệu ứng hoa Tết'}
        title={enabled ? 'Đang bật không khí Tết — Bấm để tắt' : 'Đang tắt không khí Tết — Bấm để bật'}
        className={`fixed right-5 bottom-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 ${
          enabled
            ? 'border-[#F5C6D7] bg-[#FFFFFF]/95 ring-2 ring-[#FCEAF0] hover:border-[#E87AA4]'
            : 'border-[#E5DCE0] bg-[#FFFFFF]/85 opacity-75 grayscale hover:opacity-100'
        }`}
      >
        <BlossomSvg
          petalColor={enabled ? '#F5B82E' : '#9E8F96'}
          centerColor={enabled ? '#E85D75' : '#C9BFC4'}
          size={22}
        />
      </button>
    </>
  );
}
