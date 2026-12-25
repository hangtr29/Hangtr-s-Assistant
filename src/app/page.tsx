import { DashboardClient } from '@/components/DashboardClient';
import { getTodayInVietnam } from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

export default function DashboardPage() {
  const initialDate = getTodayInVietnam();
  return <DashboardClient initialDate={initialDate} />;
}
