import { NextResponse } from 'next/server';
import {
  ensureReminderColumns,
  hasDatabaseUrl,
  normalizeTextField,
  sql,
  type Content,
  type ContentMethod,
  type ContentPriority,
  type ContentStatus,
  type ContentType,
  type GoldenSlot,
} from '@/lib/db';
import {
  getTodayInVietnam,
  GOLDEN_SLOTS,
  isValidContentPriority,
  normalizeDateValue,
  shiftDateString,
  STATUS_LABELS,
  type ReminderAlertItem,
  type RemindersAlertsResponse,
  type UrgentQueueItem,
} from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

function normalizeContentRow(row: Record<string, unknown>): Content {
  return {
    id: row.id as Content['id'],
    title: String(row.title ?? ''),
    type: (row.type === 'story' ? 'story' : 'post') as ContentType,
    method: (row.method === 'faculty' ? 'faculty' : 'event') as ContentMethod,
    faculty_id: (row.faculty_id as Content['faculty_id']) ?? null,
    source_text: row.source_text != null ? String(row.source_text) : null,
    source_url: row.source_url != null ? String(row.source_url) : null,
    cta_url: row.cta_url != null ? String(row.cta_url) : null,
    caption_final: row.caption_final != null ? String(row.caption_final) : null,
    poster_brief: normalizeTextField(row.poster_brief),
    story_text: normalizeTextField(row.story_text),
    cta_suggestion: normalizeTextField(row.cta_suggestion),
    status: (row.status as ContentStatus) ?? 'idea',
    scheduled_date: normalizeDateValue(row.scheduled_date),
    scheduled_slot: (row.scheduled_slot as GoldenSlot | null) ?? null,
    media_url: row.media_url != null ? String(row.media_url) : null,
    contact_person: row.contact_person != null ? String(row.contact_person) : null,
    priority: isValidContentPriority(row.priority) ? (row.priority as ContentPriority) : 'normal',
    reminder_at: row.reminder_at ? new Date(String(row.reminder_at)).toISOString() : null,
    deadline_at: row.deadline_at ? new Date(String(row.deadline_at)).toISOString() : null,
    reminder_note: row.reminder_note != null ? String(row.reminder_note) : null,
    created_at: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

function getVietnamHourMinute(now: Date): { hour: number; minute: number; totalMinutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return { hour, minute, totalMinutes: hour * 60 + minute };
}

function slotToMinutes(slot: GoldenSlot): number {
  const [h, m] = slot.split(':').map(Number);
  return h * 60 + m;
}

function formatTimeVn(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function diffDays(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00Z`).getTime();
  const b = new Date(`${dateB}T00:00:00Z`).getTime();
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export async function GET() {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      {
        alerts: [],
        urgentQueue: [],
        totalAlerts: 0,
        checkedAt: new Date().toISOString(),
      } satisfies RemindersAlertsResponse,
      { status: 200 }
    );
  }

  try {
    await ensureReminderColumns();

    const rows = await sql`
      SELECT *
      FROM contents
      WHERE status != 'published'
      ORDER BY created_at DESC
      LIMIT 100
    `;

    const contents = (rows as Record<string, unknown>[]).map(normalizeContentRow);
    const now = new Date();
    const nowMs = now.getTime();
    const today = getTodayInVietnam();
    const inTwoDays = shiftDateString(today, 2);
    const vnTime = getVietnamHourMinute(now);

    const alerts: ReminderAlertItem[] = [];
    const urgentQueue: UrgentQueueItem[] = [];
    const queuedIds = new Set<string>();

    // 1. Quét từng bài chưa đăng
    for (const item of contents) {
      const idKey = String(item.id);
      const priority: ContentPriority = item.priority ?? 'normal';
      const reminderMs = item.reminder_at ? new Date(item.reminder_at).getTime() : null;
      const deadlineMs = item.deadline_at ? new Date(item.deadline_at).getTime() : null;

      // a) Bài đến giờ nhắc hẹn (hoặc sắp đến trong vòng 2 tiếng)
      const isReminderDue = reminderMs !== null && reminderMs <= nowMs + 2 * 60 * 60 * 1000;
      if (isReminderDue && item.reminder_at) {
        const isPast = reminderMs <= nowMs;
        alerts.push({
          id: `rem-${idKey}`,
          kind: 'reminder_due',
          contentId: idKey,
          title: item.title,
          message: item.reminder_note
            ? `Nhắc hẹn (${formatTimeVn(item.reminder_at)}): ${item.reminder_note}`
            : `Đến giờ nhắc hẹn (${formatTimeVn(item.reminder_at)}) — Cần xử lý ngay!`,
          badge: isPast ? '⏰ Đến giờ nhắc' : '🔔 Sắp đến giờ nhắc',
          priority,
          canDismissOnDb: true,
        });
      }

      // b) Bài trễ hạn lịch đăng hoặc trễ deadline
      const isDateOverdue = Boolean(item.scheduled_date && item.scheduled_date < today);
      const isDeadlineOverdue = deadlineMs !== null && deadlineMs < nowMs;
      if (isDateOverdue || isDeadlineOverdue) {
        const daysLate = item.scheduled_date ? Math.abs(diffDays(today, item.scheduled_date)) : 0;
        alerts.push({
          id: `overdue-${idKey}`,
          kind: 'overdue',
          contentId: idKey,
          title: item.title,
          message: isDateOverdue
            ? `Trễ lịch ${daysLate > 0 ? `${daysLate} ngày` : ''} (${item.scheduled_date}) — đang ở trạng thái ${STATUS_LABELS[item.status]}.`
            : `Quá hạn chót (${formatTimeVn(item.deadline_at!)}) — chưa hoàn tất.`,
          badge: daysLate > 0 ? `🚨 Quá hạn ${daysLate} ngày` : '🚨 Trễ hạn',
          priority,
          canDismissOnDb: false,
        });

        if (!queuedIds.has(idKey)) {
          queuedIds.add(idKey);
          urgentQueue.push({
            content: item,
            tier: 'critical',
            countdownLabel: daysLate > 0 ? `⚠️ Quá hạn ${daysLate} ngày` : '⚠️ Quá hạn',
            reason: item.reminder_note || `Chưa đăng (trạng thái: ${STATUS_LABELS[item.status]})`,
          });
        }
        continue;
      }

      // c) Bài có lịch hôm nay nhưng chưa chuyển sang scheduled (chưa xong caption/poster)
      if (item.scheduled_date === today && item.status !== 'scheduled') {
        const slotMin = item.scheduled_slot ? slotToMinutes(item.scheduled_slot) : null;
        const diffMin = slotMin !== null ? slotMin - vnTime.totalMinutes : null;
        const hoursLeft = diffMin !== null ? Math.ceil(diffMin / 60) : null;

        if (diffMin === null || diffMin <= 180) {
          alerts.push({
            id: `today-${idKey}`,
            kind: 'slot_upcoming',
            contentId: idKey,
            title: item.title,
            message: item.scheduled_slot
              ? `Sắp đến giờ đăng (${item.scheduled_slot} hôm nay): đang ở "${STATUS_LABELS[item.status]}"!`
              : `Lịch đăng hôm nay nhưng vẫn ở "${STATUS_LABELS[item.status]}".`,
            badge: item.scheduled_slot ? `⚠️ ${item.scheduled_slot} hôm nay` : '⚠️ Hôm nay',
            slot: item.scheduled_slot,
            priority,
            canDismissOnDb: false,
          });
        }

        if (!queuedIds.has(idKey)) {
          queuedIds.add(idKey);
          urgentQueue.push({
            content: item,
            tier: 'critical',
            countdownLabel:
              hoursLeft !== null && hoursLeft > 0
                ? `⏰ Còn ${hoursLeft} tiếng (${item.scheduled_slot})`
                : item.scheduled_slot
                  ? `⏰ Hôm nay · ${item.scheduled_slot}`
                  : '⏰ Hôm nay',
            reason: item.reminder_note || `Cần hoàn tất trước giờ đăng`,
          });
        }
        continue;
      }

      // d) Bài có nhắc hẹn sắp tới -> đưa vào nhóm Khẩn cấp
      if (isReminderDue && item.reminder_at && !queuedIds.has(idKey)) {
        queuedIds.add(idKey);
        urgentQueue.push({
          content: item,
          tier: 'critical',
          countdownLabel: `🔔 Hẹn nhắc: ${formatTimeVn(item.reminder_at)}`,
          reason: item.reminder_note || 'Đến hẹn xử lý',
        });
        continue;
      }

      // e) Bài sắp đến hạn đăng trong 1–2 ngày tới
      if (item.scheduled_date && item.scheduled_date > today && item.scheduled_date <= inTwoDays) {
        const daysLeft = diffDays(item.scheduled_date, today);
        if (!queuedIds.has(idKey)) {
          queuedIds.add(idKey);
          urgentQueue.push({
            content: item,
            tier: 'soon',
            countdownLabel: `⏰ Còn ${daysLeft} ngày (${item.scheduled_slot || item.scheduled_date})`,
            reason: item.reminder_note || `Trạng thái: ${STATUS_LABELS[item.status]}`,
          });
        }
        continue;
      }

      // f) Bài ưu tiên cao / hỏa tốc chưa hoàn tất
      if (priority === 'urgent' || priority === 'high') {
        if (priority === 'urgent') {
          alerts.push({
            id: `prio-${idKey}`,
            kind: 'high_priority',
            contentId: idKey,
            title: item.title,
            message: `Bài Hỏa tốc đang ở "${STATUS_LABELS[item.status]}" — cần ưu tiên xử lý.`,
            badge: '🚨 Hỏa tốc',
            priority,
            canDismissOnDb: false,
          });
        }
        if (!queuedIds.has(idKey)) {
          queuedIds.add(idKey);
          urgentQueue.push({
            content: item,
            tier: priority === 'urgent' ? 'critical' : 'high',
            countdownLabel: item.reminder_at
              ? `🔔 Nhắc: ${formatTimeVn(item.reminder_at)}`
              : priority === 'urgent'
                ? '🚨 Hỏa tốc'
                : '🔥 Ưu tiên cao',
            reason: item.reminder_note || `Trạng thái: ${STATUS_LABELS[item.status]}`,
          });
        }
      }
    }

    // 2. Quét slot giờ vàng hôm nay sắp tới (trong 90 phút tới) mà chưa có bài nào
    const todaySlotsFilled = new Set(
      contents
        .filter((c) => c.scheduled_date === today && c.scheduled_slot)
        .map((c) => c.scheduled_slot as GoldenSlot)
    );

    for (const slot of GOLDEN_SLOTS) {
      const slotMin = slotToMinutes(slot);
      const diffMin = slotMin - vnTime.totalMinutes;
      if (diffMin > 0 && diffMin <= 90 && !todaySlotsFilled.has(slot)) {
        alerts.push({
          id: `empty-slot-${today}-${slot}`,
          kind: 'slot_upcoming',
          contentId: null,
          title: `Khung giờ vàng ${slot} hôm nay đang trống`,
          message: `Còn ~${diffMin} phút nữa đến khung ${slot} nhưng chưa có bài nào được gán.`,
          badge: `⚠️ Trống slot ${slot}`,
          slot,
          canDismissOnDb: false,
        });
      }
    }

    // Sắp xếp urgentQueue: critical -> soon -> high, rồi theo priority
    const tierRank = { critical: 0, soon: 1, high: 2 };
    const prioRank = { urgent: 0, high: 1, normal: 2 };
    urgentQueue.sort((a, b) => {
      if (tierRank[a.tier] !== tierRank[b.tier]) return tierRank[a.tier] - tierRank[b.tier];
      return prioRank[a.content.priority ?? 'normal'] - prioRank[b.content.priority ?? 'normal'];
    });

    const payload: RemindersAlertsResponse = {
      alerts,
      urgentQueue: urgentQueue.slice(0, 12),
      totalAlerts: alerts.length,
      checkedAt: now.toISOString(),
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('[GET /api/reminders/alerts] Lỗi truy vấn nhắc hẹn:', error);
    return NextResponse.json(
      { error: 'Không thể tải danh sách nhắc hẹn.' },
      { status: 500 }
    );
  }
}
