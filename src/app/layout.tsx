import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';
import { Sidebar } from '@/components/Sidebar';
import { NotificationBell } from '@/components/NotificationBell';
import { TetAtmosphere } from '@/components/TetAtmosphere';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Hangtr's Assistant — Quản lý Fanpage ĐH Bình Dương (BDU)",
  description:
    'Trợ lý quản lý nội dung, khung giờ vàng và lịch đăng Fanpage chính thức Trường Đại học Bình Dương (BDU).',
  icons: {
    icon: '/bdu-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`theme-dark ${beVietnamPro.variable}`}>
      <body className="min-h-screen bg-[#FFF8FA] font-sans text-[#2D2328]">
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Sidebar />
          <main className="flex-1 lg:pl-[272px]">
            <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
              <div className="mb-4 flex items-center justify-end">
                <NotificationBell />
              </div>
              {children}
            </div>
          </main>
        </div>
        <TetAtmosphere />
      </body>
    </html>
  );
}
