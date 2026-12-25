'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  LayoutList,
  Link2,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { Content, ContentStatus, ContentType, GoldenSlot } from '@/lib/db';
import {
  getTodayInVietnam,
  GOLDEN_SLOTS,
  PRIORITY_BADGE_CLASSES,
  PRIORITY_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
} from '@/lib/bdu-rules';
import { usePersistedDraft } from '@/lib/use-persisted-draft';
import { PipelineStepper } from './PipelineStepper';
import { emitRemindersUpdated, ReminderModal } from './ReminderModal';

type StatusFilter = 'all' | 'active' | ContentStatus;
type TypeFilter = 'all' | ContentType;
type ViewMode = 'review' | 'list';

interface ScheduleDraft extends Record<string, unknown> {
  viewMode: ViewMode;
  filterDate: string;
  filterStatus: StatusFilter;
  filterType: TypeFilter;
  title: string;
  sourceText: string;
  type: ContentType;
  status: ContentStatus;
  scheduledDate: string;
  scheduledSlot: GoldenSlot | '';
  sourceUrl: string;
  contactPerson: string;
}

const INITIAL_SCHEDULE_DRAFT: ScheduleDraft = {
  viewMode: 'review',
  filterDate: '',
  filterStatus: 'active',
  filterType: 'all',
  title: '',
  sourceText: '',
  type: 'post',
  status: 'idea',
  scheduledDate: '',
  scheduledSlot: '',
  sourceUrl: '',
  contactPerson: '',
};

const STORAGE_KEY = 'hangtr_draft_schedule_v1';

export function ScheduleClient() {
  const {
    value: draft,
    updateDraft,
    clearDraft,
  } = usePersistedDraft<ScheduleDraft>(STORAGE_KEY, INITIAL_SCHEDULE_DRAFT, {
    debounceMs: 300,
  });

  const {
    viewMode,
    filterDate,
    filterStatus,
    filterType,
    title,
    sourceText,
    type,
    status,
    scheduledDate,
    scheduledSlot,
    sourceUrl,
    contactPerson,
  } = draft;

  const [contents, setContents] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingNew, setSavingNew] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [expandedSourceIds, setExpandedSourceIds] = useState<Record<string, boolean>>({});
  const [previewItem, setPreviewItem] = useState<Content | null>(null);
  const [reminderTarget, setReminderTarget] = useState<Content | null>(null);

  // Inline schedule picker ("Đăng lên Lịch")
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [schedDate, setSchedDate] = useState<string>(getTodayInVietnam());
  const [schedSlot, setSchedSlot] = useState<GoldenSlot>('10:00');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editType, setEditType] = useState<ContentType>('post');
  const [editStatus, setEditStatus] = useState<ContentStatus>('idea');
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState<GoldenSlot | ''>('');
  const [editContact, setEditContact] = useState('');

  const fetchContents = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/contents', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể tải danh sách Takenote & Lịch từ Neon.');
        return;
      }
      setContents(Array.isArray(data.contents) ? (data.contents as Content[]) : []);
    } catch {
      setErrorMsg('Lỗi kết nối tới API /api/contents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContents();
  }, [fetchContents]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const hasFormDraft = Boolean(
    title.trim() ||
      sourceText.trim() ||
      sourceUrl.trim() ||
      contactPerson.trim() ||
      scheduledDate
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || savingNew) return;
    setSavingNew(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/contents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          type,
          method: 'event',
          status,
          source_text: sourceText.trim() || null,
          source_url: sourceUrl.trim() || null,
          contact_person: contactPerson.trim() || null,
          scheduled_date: scheduledDate || null,
          scheduled_slot: scheduledDate && scheduledSlot ? scheduledSlot : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu nội dung vào Neon.');
        return;
      }

      const nextFilterPatch: Partial<ScheduleDraft> = {
        title: '',
        sourceText: '',
        sourceUrl: '',
        contactPerson: '',
        scheduledDate: '',
        scheduledSlot: '',
        type: 'post',
        status: 'idea',
      };

      // Nếu bộ lọc đang ẩn đúng bài vừa tạo, tự động mở bộ lọc để người dùng thấy ngay bài mới lưu
      if (filterType !== 'all' && filterType !== type) {
        nextFilterPatch.filterType = 'all';
      }
      if (filterDate && scheduledDate !== filterDate) {
        nextFilterPatch.filterDate = '';
      }
      if (
        (filterStatus === 'active' && status === 'published') ||
        (filterStatus !== 'all' && filterStatus !== 'active' && filterStatus !== status)
      ) {
        nextFilterPatch.filterStatus = status === 'published' ? 'all' : 'active';
      }

      updateDraft(nextFilterPatch);
      await fetchContents();
      setToast(data.warningMessage || 'Đã lưu vào Takenote / Lịch trên Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu vào Neon.');
    } finally {
      setSavingNew(false);
    }
  }

  async function handlePatch(
    id: Content['id'],
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể cập nhật bản ghi trên Neon.');
        return false;
      }
      await fetchContents();
      emitRemindersUpdated();
      setToast(successMsg);
      return true;
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật.');
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishToSchedule(item: Content) {
    if (!schedDate) {
      setErrorMsg('Vui lòng chọn ngày đăng lịch.');
      return;
    }
    const ok = await handlePatch(
      item.id,
      {
        status: 'scheduled',
        scheduled_date: schedDate,
        scheduled_slot: schedSlot,
      },
      `Đã đăng "${item.title}" lên Lịch (${schedDate} · ${schedSlot}).`
    );
    if (ok) setSchedulingId(null);
  }

  function startEdit(item: Content) {
    setEditingId(String(item.id));
    setEditTitle(item.title);
    setEditCaption(item.caption_final ?? item.source_text ?? '');
    setEditType(item.type);
    setEditStatus(item.status);
    setEditDate(item.scheduled_date ?? '');
    setEditSlot(item.scheduled_slot ?? '');
    setEditContact(item.contact_person ?? '');
    setSchedulingId(null);
    setConfirmDeleteId(null);
    setErrorMsg(null);
  }

  async function handleSaveEdit(item: Content) {
    if (!editTitle.trim()) {
      setErrorMsg('Tiêu đề không được để trống.');
      return;
    }
    const ok = await handlePatch(
      item.id,
      {
        title: editTitle.trim(),
        type: editType,
        status: editStatus,
        scheduled_date: editDate || null,
        scheduled_slot: editDate && editSlot ? editSlot : null,
        caption_final: editCaption.trim() || null,
        contact_person: editContact.trim() || null,
      },
      `Đã cập nhật "${editTitle.trim()}" trên Neon.`
    );
    if (ok) setEditingId(null);
  }

  async function handleDelete(id: Content['id']) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${key}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể xóa bản ghi.');
        return;
      }
      setConfirmDeleteId(null);
      await fetchContents();
      setToast('Đã xóa bản ghi khỏi Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa.');
    } finally {
      setBusyId(null);
    }
  }

  const filteredContents = contents.filter((item) => {
    if (filterDate && item.scheduled_date !== filterDate) return false;
    if (filterType !== 'all' && item.type !== filterType) return false;
    if (filterStatus === 'active') return item.status !== 'published';
    if (filterStatus !== 'all') return item.status === filterStatus;
    return true;
  });

  async function handleCopyText(copyId: string, text: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(copyId);
      setTimeout(() => setCopiedKey((prev) => (prev === copyId ? null : prev)), 2000);
    } catch {
      // Ignore clipboard error
    }
  }

  function toggleCardExpand(id: string) {
    setExpandedCardIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleAllCards() {
    const allExpanded =
      filteredContents.length > 0 &&
      filteredContents.every((c) => Boolean(expandedCardIds[String(c.id)]));
    if (allExpanded) {
      setExpandedCardIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const c of filteredContents) {
        next[String(c.id)] = true;
      }
      setExpandedCardIds(next);
    }
  }

  function toggleSourcePreview(id: string) {
    setExpandedSourceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const queueCounts = {
    idea: contents.filter((c) => c.status === 'idea').length,
    editing: contents.filter((c) => c.status === 'editing').length,
    design: contents.filter((c) => c.status === 'design').length,
    scheduled: contents.filter((c) => c.status === 'scheduled').length,
    published: contents.filter((c) => c.status === 'published').length,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2D2328]">Takenote &amp; Lịch nội dung</h1>
            <p className="text-xs text-[#7A636E]">
              Đồng bộ trực tiếp với bảng <code className="font-semibold">contents</code> trên Neon
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchContents}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Thanh tiến độ Pipeline (bấm từng chặng để lọc nhanh) */}
      <PipelineStepper
        activeStatus={
          filterStatus !== 'all' && filterStatus !== 'active' ? filterStatus : undefined
        }
        counts={queueCounts}
        onSelectStage={(st) => updateDraft({ filterStatus: st })}
      />

      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-2.5 text-xs font-medium text-[#1E7A45]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </span>
          <button type="button" onClick={() => setToast(null)} className="font-semibold underline">
            Đóng
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} aria-label="Đóng lỗi">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Form thêm Takenote / Lịch mới (lưu nháp localStorage) */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#2D2328]">Thêm nhanh vào Takenote / Lịch</h2>
          {hasFormDraft ? (
            <button
              type="button"
              onClick={() => {
                clearDraft();
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Xóa nháp</span>
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => updateDraft({ title: e.target.value })}
            placeholder="Tiêu đề bài viết / ý tưởng Takenote..."
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-5"
          />

          <select
            aria-label="Loại nội dung"
            value={type}
            onChange={(e) => updateDraft({ type: e.target.value as ContentType })}
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] md:col-span-2"
          >
            <option value="post">Post (≤3/ngày)</option>
            <option value="story">Story</option>
          </select>

          <select
            aria-label="Trạng thái"
            value={status}
            onChange={(e) => updateDraft({ status: e.target.value as ContentStatus })}
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] md:col-span-2"
          >
            {STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Ngày đăng dự kiến"
            value={scheduledDate}
            onChange={(e) => updateDraft({ scheduledDate: e.target.value })}
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-2 text-xs text-[#2D2328] md:col-span-2"
          />

          <select
            aria-label="Khung giờ vàng"
            value={scheduledSlot}
            disabled={!scheduledDate}
            onChange={(e) => updateDraft({ scheduledSlot: e.target.value as GoldenSlot | '' })}
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-2 text-xs text-[#2D2328] disabled:opacity-50 md:col-span-1"
          >
            <option value="">Giờ</option>
            {GOLDEN_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>

          <textarea
            rows={2}
            value={sourceText}
            onChange={(e) => updateDraft({ sourceText: e.target.value })}
            placeholder="Nội dung ghi chú / ý chính..."
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-12"
          />

          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => updateDraft({ sourceUrl: e.target.value })}
            placeholder="Link nguồn (tuỳ chọn)"
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-5"
          />

          <input
            type="text"
            value={contactPerson}
            onChange={(e) => updateDraft({ contactPerson: e.target.value })}
            placeholder="Đầu mối liên hệ"
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-4"
          />

          <button
            type="submit"
            disabled={savingNew || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-50 md:col-span-3"
          >
            {savingNew ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Lưu vào Takenote / Lịch</span>
          </button>
        </div>
      </form>

      {/* Bộ lọc ngày / trạng thái / loại + chuyển chế độ Review tổng / Danh sách gọn */}
      <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5DDE5] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Chuyển chế độ xem */}
            <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
              <button
                type="button"
                onClick={() => updateDraft({ viewMode: 'review' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'review'
                    ? 'bg-[#E87AA4] text-white shadow-sm'
                    : 'text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Review tổng ({filteredContents.length})</span>
              </button>
              <button
                type="button"
                onClick={() => updateDraft({ viewMode: 'list' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'list'
                    ? 'bg-[#E87AA4] text-white shadow-sm'
                    : 'text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>Danh sách gọn</span>
              </button>
            </div>

            {viewMode === 'review' && filteredContents.length > 0 ? (
              <button
                type="button"
                onClick={toggleAllCards}
                className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
              >
                {filteredContents.every((c) => Boolean(expandedCardIds[String(c.id)])) ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Thu gọn tất cả</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Mở tất cả</span>
                  </>
                )}
              </button>
            ) : null}

            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs text-[#2D2328]">
              <Calendar className="h-3.5 w-3.5 text-[#E87AA4]" />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => updateDraft({ filterDate: e.target.value })}
                className="bg-transparent text-xs focus:outline-none"
                aria-label="Lọc theo ngày đăng"
              />
            </label>
            {filterDate ? (
              <button
                type="button"
                onClick={() => updateDraft({ filterDate: '' })}
                className="text-xs font-semibold text-[#B83B6E] hover:underline"
              >
                Bỏ lọc ngày
              </button>
            ) : null}

            <select
              aria-label="Lọc theo loại"
              value={filterType}
              onChange={(e) => updateDraft({ filterType: e.target.value as TypeFilter })}
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328]"
            >
              <option value="all">Tất cả loại</option>
              <option value="post">Chỉ Post</option>
              <option value="story">Chỉ Story</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['active', 'all', ...STATUS_ORDER] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => updateDraft({ filterStatus: st })}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  filterStatus === st
                    ? 'bg-[#E87AA4] text-white'
                    : 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5] hover:bg-[#FCEAF0]'
                }`}
              >
                {st === 'all'
                  ? `Tất cả (${contents.length})`
                  : st === 'active'
                    ? `Hàng chờ (${contents.length - queueCounts.published})`
                    : `${STATUS_LABELS[st]} (${queueCounts[st]})`}
              </button>
            ))}
          </div>
        </div>

        {filteredContents.length < contents.length &&
        (filterType !== 'all' || Boolean(filterDate)) ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <span>
              Đang bật bộ lọc (
              {[
                filterType === 'story' ? 'Chỉ Story' : filterType === 'post' ? 'Chỉ Post' : '',
                filterDate ? `Ngày ${filterDate}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              ) — đang hiện <strong>{filteredContents.length}</strong>/{contents.length} bài.
            </span>
            <button
              type="button"
              onClick={() => updateDraft({ filterType: 'all', filterDate: '' })}
              className="font-semibold text-[#B83B6E] underline"
            >
              Hiện tất cả
            </button>
          </div>
        ) : null}

        {loading && contents.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Đang tải dữ liệu từ Neon...
          </div>
        ) : filteredContents.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Không có nội dung nào khớp bộ lọc hiện tại.
          </div>
        ) : viewMode === 'review' ? (
          /* CHẾ ĐỘ REVIEW TỔNG HÀNG CHỜ (dạng Accordion thu gọn, bấm dropdown để xổ chi tiết) */
          <div className="mt-3 space-y-2.5">
            {filteredContents.map((item, idx) => {
              const key = String(item.id);
              const isBusy = busyId === key;
              const isEditing = editingId === key;
              const isScheduling = schedulingId === key;
              const isStory = item.type === 'story';
              const isExpanded = Boolean(expandedCardIds[key]);
              const showSource = Boolean(expandedSourceIds[key]);

              if (isEditing) {
                return (
                  <div
                    key={key}
                    className="space-y-2.5 rounded-2xl border border-[#E87AA4] bg-[#FFF8FA]/60 p-4"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-white px-3 py-1.5 text-sm font-medium text-[#2D2328] sm:col-span-5"
                      />
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as ContentType)}
                        className="rounded-xl border border-[#F5DDE5] bg-white px-2 py-1.5 text-xs font-semibold sm:col-span-2"
                      >
                        <option value="post">Post</option>
                        <option value="story">Story</option>
                      </select>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ContentStatus)}
                        className="rounded-xl border border-[#F5DDE5] bg-white px-2 py-1.5 text-xs font-semibold sm:col-span-2"
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-white px-2 py-1.5 text-xs sm:col-span-2"
                      />
                      <select
                        value={editSlot}
                        disabled={!editDate}
                        onChange={(e) => setEditSlot(e.target.value as GoldenSlot | '')}
                        className="rounded-xl border border-[#F5DDE5] bg-white px-2 py-1.5 text-xs disabled:opacity-50 sm:col-span-1"
                      >
                        <option value="">Giờ</option>
                        {GOLDEN_SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows={6}
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      placeholder="Caption / Nội dung..."
                      className="w-full rounded-xl border border-[#F5DDE5] bg-white px-3 py-2 text-xs leading-relaxed text-[#2D2328]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={editContact}
                        onChange={(e) => setEditContact(e.target.value)}
                        placeholder="Đầu mối liên hệ"
                        className="w-full rounded-xl border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs sm:max-w-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A636E]"
                        >
                          Huỷ
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveEdit(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592]"
                        >
                          {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                          <span>Lưu Neon</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <article
                  key={key}
                  className="overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA]/45 shadow-sm"
                >
                  {/* Header thẻ review (bấm tiêu đề hoặc nút dropdown để xổ xuống) */}
                  <div
                    className={`flex flex-col gap-2.5 bg-[#FFFFFF] px-4 py-3 lg:flex-row lg:items-center lg:justify-between ${
                      isExpanded || isScheduling ? 'border-b border-[#F5DDE5]' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCardExpand(key)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? 'Thu gọn chi tiết' : 'Mở xem chi tiết'}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] text-[#B83B6E] transition hover:bg-[#FCEAF0]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FCEAF0] text-[11px] font-bold text-[#B83B6E]">
                          {idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            isStory ? 'bg-[#FCEAF0] text-[#B83B6E]' : 'bg-[#2D2328] text-white'
                          }`}
                        >
                          {isStory ? <Sparkles className="h-2.5 w-2.5" /> : <FileText className="h-2.5 w-2.5" />}
                          {isStory ? 'Story' : 'Post'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCardExpand(key)}
                          className="text-left text-sm font-bold text-[#2D2328] hover:text-[#B83B6E]"
                        >
                          {item.title}
                        </button>
                        {item.priority && item.priority !== 'normal' ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              PRIORITY_BADGE_CLASSES[item.priority]
                            }`}
                          >
                            {PRIORITY_LABELS[item.priority]}
                          </span>
                        ) : null}
                        {item.reminder_at ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAF0] px-2 py-0.5 text-[10px] font-semibold text-[#B83B6E]">
                            <Bell className="h-2.5 w-2.5" />
                            Nhắc hẹn
                          </span>
                        ) : null}
                        {item.scheduled_date ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5C6D7]">
                            <Clock className="h-3 w-3 text-[#E87AA4]" />
                            {item.scheduled_date}
                            {item.scheduled_slot ? ` · ${item.scheduled_slot}` : ''}
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F8F3F5] px-2 py-0.5 text-[11px] text-[#7A636E]">
                            Chưa gắn lịch
                          </span>
                        )}
                      </div>

                      {isExpanded ? (
                        <div className="flex flex-wrap items-center gap-3 pl-8 text-[11px] text-[#7A636E]">
                          {item.contact_person ? (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3 text-[#E87AA4]" />
                              {item.contact_person}
                            </span>
                          ) : null}
                          {item.cta_url ? (
                            <a
                              href={item.cta_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#B83B6E] hover:underline"
                            >
                              <Link2 className="h-3 w-3" />
                              <span>CTA: {item.cta_url}</span>
                            </a>
                          ) : null}
                          {item.source_url ? (
                            <a
                              href={item.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#7A636E] hover:text-[#B83B6E] hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Link bài gốc</span>
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {/* Thanh thao tác duyệt nhanh */}
                    <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                      {item.status !== 'published' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (isScheduling) {
                              setSchedulingId(null);
                            } else {
                              setSchedulingId(key);
                              setSchedDate(item.scheduled_date || getTodayInVietnam());
                              setSchedSlot(item.scheduled_slot || '10:00');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                        >
                          <Calendar className="h-3 w-3" />
                          <span>Đăng lên Lịch</span>
                        </button>
                      ) : null}

                      {item.status !== 'published' ? (
                        <Link
                          href={`/ai-studio?id=${encodeURIComponent(key)}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Sửa ở AI Studio</span>
                        </Link>
                      ) : null}

                      <select
                        aria-label={`Trạng thái ${item.title}`}
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          handlePatch(
                            item.id,
                            { status: e.target.value as ContentStatus },
                            `Đã chuyển "${item.title}" sang ${STATUS_LABELS[e.target.value as ContentStatus]}.`
                          )
                        }
                        className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold focus:outline-none ${
                          STATUS_BADGE_CLASSES[item.status]
                        }`}
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setReminderTarget(item)}
                        title="Đặt nhắc hẹn & ưu tiên"
                        className={`rounded-xl border p-1.5 transition ${
                          item.reminder_at || (item.priority && item.priority !== 'normal')
                            ? 'border-[#F5C6D7] bg-[#FCEAF0] text-[#B83B6E]'
                            : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#B83B6E]'
                        }`}
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(item)}
                        aria-label="Sửa"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteId === key ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          Xóa?
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(key)}
                          aria-label="Xóa"
                          className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Khung chọn lịch inline nếu đang mở */}
                  {isScheduling ? (
                    <div className="flex flex-wrap items-center gap-2 border-b border-[#F5DDE5] bg-[#FCEAF0]/40 px-4 py-2.5">
                      <span className="text-xs font-semibold text-[#2D2328]">Chọn lịch đăng:</span>
                      <input
                        type="date"
                        value={schedDate}
                        onChange={(e) => setSchedDate(e.target.value)}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-2.5 py-1 text-xs"
                      />
                      <select
                        value={schedSlot}
                        onChange={(e) => setSchedSlot(e.target.value as GoldenSlot)}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-2.5 py-1 text-xs font-semibold"
                      >
                        {GOLDEN_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePublishToSchedule(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1 text-xs font-semibold text-white hover:bg-[#D96592]"
                      >
                        {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        <span>Xác nhận lên lịch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSchedulingId(null)}
                        className="text-xs font-semibold text-[#7A636E] hover:text-[#2D2328]"
                      >
                        Đóng
                      </button>
                    </div>
                  ) : null}

                  {/* Nội dung đầy đủ: chỉ xổ xuống khi bấm dropdown */}
                  {isExpanded ? (
                  <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-12">
                    <div
                      className={`rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] p-3.5 ${
                        item.poster_brief ? 'lg:col-span-7' : 'lg:col-span-12'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D2328]">
                          <FileText className="h-3.5 w-3.5 text-[#E87AA4]" />
                          {item.caption_final ? 'Caption hoàn chỉnh' : 'Nội dung ghi chú / nguồn'}
                        </span>
                        {item.caption_final || item.source_text ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                `cap-${key}`,
                                item.caption_final || item.source_text || ''
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                          >
                            {copiedKey === `cap-${key}` ? (
                              <>
                                <Check className="h-3 w-3 text-[#1E7A45]" />
                                <span>Đã copy</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        ) : null}
                      </div>

                      {item.caption_final || item.source_text ? (
                        <div className="max-h-72 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#2D2328]">
                          {item.caption_final || item.source_text}
                        </div>
                      ) : (
                        <p className="text-xs italic text-[#7A636E]">
                          Chưa có caption. Bấm &ldquo;Sửa ở AI Studio&rdquo; để biên tập.
                        </p>
                      )}

                      {item.caption_final && item.source_text ? (
                        <div className="mt-2.5 border-t border-[#F5DDE5] pt-2">
                          <button
                            type="button"
                            onClick={() => toggleSourcePreview(key)}
                            className="text-[11px] font-semibold text-[#7A636E] hover:text-[#B83B6E] hover:underline"
                          >
                            {showSource ? 'Ẩn nội dung nguồn gốc' : 'Xem nội dung nguồn gốc để đối chiếu'}
                          </button>
                          {showSource ? (
                            <div className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-[#FFF8FA] p-2.5 whitespace-pre-wrap text-[11px] leading-relaxed text-[#7A636E]">
                              {item.source_text}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {item.poster_brief ? (
                      <div className="rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] p-3.5 lg:col-span-5">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D2328]">
                            <ImageIcon className="h-3.5 w-3.5 text-[#E87AA4]" />
                            Brief thiết kế Poster
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(`brief-${key}`, item.poster_brief || '')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                          >
                            {copiedKey === `brief-${key}` ? (
                              <>
                                <Check className="h-3 w-3 text-[#1E7A45]" />
                                <span>Đã copy</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#7A636E]">
                          {item.poster_brief}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#F5DDE5]">
            {filteredContents.map((item) => {
              const key = String(item.id);
              const isBusy = busyId === key;
              const isEditing = editingId === key;
              const isScheduling = schedulingId === key;
              const isStory = item.type === 'story';
              const bodyPreview = item.caption_final || item.source_text;

              if (isEditing) {
                return (
                  <div key={key} className="space-y-2.5 py-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-sm font-medium text-[#2D2328] sm:col-span-5"
                      />
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as ContentType)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-xs font-semibold sm:col-span-2"
                      >
                        <option value="post">Post</option>
                        <option value="story">Story</option>
                      </select>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ContentStatus)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-xs font-semibold sm:col-span-2"
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-xs sm:col-span-2"
                      />
                      <select
                        value={editSlot}
                        disabled={!editDate}
                        onChange={(e) => setEditSlot(e.target.value as GoldenSlot | '')}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-xs disabled:opacity-50 sm:col-span-1"
                      >
                        <option value="">Giờ</option>
                        {GOLDEN_SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows={3}
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      placeholder="Caption / Nội dung..."
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={editContact}
                        onChange={(e) => setEditContact(e.target.value)}
                        placeholder="Đầu mối liên hệ"
                        className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs sm:max-w-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs font-semibold text-[#7A636E]"
                        >
                          Huỷ
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveEdit(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592]"
                        >
                          {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                          <span>Lưu Neon</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={key} className="space-y-2 py-3.5">
                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            isStory ? 'bg-[#FCEAF0] text-[#B83B6E]' : 'bg-[#2D2328] text-white'
                          }`}
                        >
                          {isStory ? <Sparkles className="h-2.5 w-2.5" /> : <FileText className="h-2.5 w-2.5" />}
                          {isStory ? 'Story' : 'Post'}
                        </span>
                        <h3 className="text-sm font-semibold text-[#2D2328]">{item.title}</h3>
                        {item.scheduled_date ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-medium text-[#7A636E] ring-1 ring-[#F5DDE5]">
                            <Clock className="h-3 w-3 text-[#E87AA4]" />
                            {item.scheduled_date}
                            {item.scheduled_slot ? ` · ${item.scheduled_slot}` : ''}
                          </span>
                        ) : null}
                      </div>

                      {bodyPreview ? (
                        <p className="line-clamp-2 whitespace-pre-wrap text-xs text-[#7A636E]">
                          {bodyPreview}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7A636E]">
                        {item.contact_person ? (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3 text-[#E87AA4]" />
                            {item.contact_person}
                          </span>
                        ) : null}
                        {item.source_url ? (
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#B83B6E] hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Link gốc</span>
                          </a>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                      {/* Xem nhanh chi tiết khi đang ở chế độ Danh sách gọn */}
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] font-semibold text-[#2D2328] hover:bg-[#FCEAF0]"
                      >
                        <Eye className="h-3 w-3 text-[#E87AA4]" />
                        <span>Xem</span>
                      </button>

                      {/* Đăng lên Lịch */}
                      {item.status !== 'published' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (isScheduling) {
                              setSchedulingId(null);
                            } else {
                              setSchedulingId(key);
                              setSchedDate(item.scheduled_date || getTodayInVietnam());
                              setSchedSlot(item.scheduled_slot || '10:00');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                        >
                          <Calendar className="h-3 w-3" />
                          <span>Đăng lên Lịch</span>
                        </button>
                      ) : null}

                      {/* Mở trong AI Studio */}
                      {item.status !== 'published' ? (
                        <Link
                          href={`/ai-studio?id=${encodeURIComponent(key)}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>AI Studio</span>
                        </Link>
                      ) : null}

                      {/* Đổi trạng thái */}
                      <select
                        aria-label={`Trạng thái ${item.title}`}
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          handlePatch(
                            item.id,
                            { status: e.target.value as ContentStatus },
                            `Đã chuyển "${item.title}" sang ${STATUS_LABELS[e.target.value as ContentStatus]}.`
                          )
                        }
                        className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold focus:outline-none ${
                          STATUS_BADGE_CLASSES[item.status]
                        }`}
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setReminderTarget(item)}
                        title="Đặt nhắc hẹn & ưu tiên"
                        className={`rounded-xl border p-1.5 transition ${
                          item.reminder_at || (item.priority && item.priority !== 'normal')
                            ? 'border-[#F5C6D7] bg-[#FCEAF0] text-[#B83B6E]'
                            : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#B83B6E]'
                        }`}
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(item)}
                        aria-label="Sửa"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteId === key ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          Xóa?
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(key)}
                          aria-label="Xóa"
                          className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Thanh chọn ngày & khung giờ vàng khi bấm "Đăng lên Lịch" */}
                  {isScheduling ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5">
                      <span className="text-xs font-semibold text-[#2D2328]">Chọn lịch đăng:</span>
                      <input
                        type="date"
                        value={schedDate}
                        onChange={(e) => setSchedDate(e.target.value)}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-2.5 py-1 text-xs"
                      />
                      <select
                        value={schedSlot}
                        onChange={(e) => setSchedSlot(e.target.value as GoldenSlot)}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-2.5 py-1 text-xs font-semibold"
                      >
                        {GOLDEN_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePublishToSchedule(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1 text-xs font-semibold text-white hover:bg-[#D96592]"
                      >
                        {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        <span>Xác nhận lên lịch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSchedulingId(null)}
                        className="text-xs font-semibold text-[#7A636E] hover:text-[#2D2328]"
                      >
                        Đóng
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal xem chi tiết đầy đủ khi bấm "Xem" ở chế độ Danh sách gọn */}
      {previewItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/45 p-4 backdrop-blur-[1px]"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F5DDE5] pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      previewItem.type === 'story'
                        ? 'bg-[#FCEAF0] text-[#B83B6E]'
                        : 'bg-[#2D2328] text-white'
                    }`}
                  >
                    {previewItem.type === 'story' ? 'Story' : 'Post'}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      STATUS_BADGE_CLASSES[previewItem.status]
                    }`}
                  >
                    {STATUS_LABELS[previewItem.status]}
                  </span>
                  {previewItem.scheduled_date ? (
                    <span className="text-xs font-medium text-[#7A636E]">
                      {previewItem.scheduled_date}
                      {previewItem.scheduled_slot ? ` · ${previewItem.scheduled_slot}` : ''}
                    </span>
                  ) : null}
                </div>
                <h2 className="text-base font-bold text-[#2D2328]">{previewItem.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Đóng xem chi tiết"
                className="rounded-xl p-1.5 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2D2328]">
                    {previewItem.caption_final ? 'Caption hoàn chỉnh' : 'Nội dung nguồn'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        'modal-cap',
                        previewItem.caption_final || previewItem.source_text || ''
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5DDE5]"
                  >
                    {copiedKey === 'modal-cap' ? (
                      <>
                        <Check className="h-3 w-3 text-[#1E7A45]" />
                        <span>Đã copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#2D2328]">
                  {previewItem.caption_final || previewItem.source_text || '(Chưa có nội dung)'}
                </div>
              </div>

              {previewItem.poster_brief ? (
                <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2D2328]">Brief thiết kế Poster</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText('modal-brief', previewItem.poster_brief || '')
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5DDE5]"
                    >
                      {copiedKey === 'modal-brief' ? (
                        <>
                          <Check className="h-3 w-3 text-[#1E7A45]" />
                          <span>Đã copy</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="whitespace-pre-wrap text-xs leading-relaxed text-[#7A636E]">
                    {previewItem.poster_brief}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex flex-wrap gap-3 text-xs text-[#7A636E]">
                  {previewItem.contact_person ? (
                    <span>Đầu mối: {previewItem.contact_person}</span>
                  ) : null}
                  {previewItem.cta_url ? (
                    <a
                      href={previewItem.cta_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B83B6E] underline"
                    >
                      Link CTA
                    </a>
                  ) : null}
                </div>

                <Link
                  href={`/ai-studio?id=${encodeURIComponent(String(previewItem.id))}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D96592]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Mở trong AI Studio</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <ReminderModal
        open={Boolean(reminderTarget)}
        content={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onSaved={async (msg) => {
          await fetchContents();
          setToast(msg);
        }}
      />
    </div>
  );
}
