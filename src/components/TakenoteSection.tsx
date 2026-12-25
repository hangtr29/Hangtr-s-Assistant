'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  NotebookPen,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import type { Content, ContentStatus, ContentType, GoldenSlot } from '@/lib/db';
import {
  GOLDEN_SLOTS,
  PRIORITY_BADGE_CLASSES,
  PRIORITY_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
} from '@/lib/bdu-rules';
import { usePersistedDraft } from '@/lib/use-persisted-draft';

interface TakenoteSectionProps {
  items: Content[];
  selectedDate: string;
  onRefresh: (toastMessage?: string) => Promise<void> | void;
  onOpenReminder?: (item: Content) => void;
}

type FilterMode = 'active' | 'all' | ContentStatus;

interface TakenoteDraft extends Record<string, unknown> {
  title: string;
  sourceText: string;
  type: ContentType;
  status: ContentStatus;
  sourceUrl: string;
  contactPerson: string;
  filter: FilterMode;
}

const INITIAL_TAKENOTE_DRAFT: TakenoteDraft = {
  title: '',
  sourceText: '',
  type: 'post',
  status: 'idea',
  sourceUrl: '',
  contactPerson: '',
  filter: 'active',
};

const TAKENOTE_DRAFT_KEY = 'hangtr_draft_takenote_v1';

export function TakenoteSection({
  items,
  selectedDate,
  onRefresh,
  onOpenReminder,
}: TakenoteSectionProps) {
  const router = useRouter();
  // Form Takenote nhanh + bộ lọc trạng thái lưu tự động localStorage
  const {
    value: draft,
    updateDraft,
    clearDraft,
  } = usePersistedDraft<TakenoteDraft>(TAKENOTE_DRAFT_KEY, INITIAL_TAKENOTE_DRAFT, {
    debounceMs: 300,
  });

  const { title, sourceText, type, status, sourceUrl, contactPerson, filter } = draft;
  const [savingNew, setSavingNew] = useState(false);

  // Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const hasFormDraft = Boolean(
    title.trim() || sourceText.trim() || sourceUrl.trim() || contactPerson.trim()
  );

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [editType, setEditType] = useState<ContentType>('post');
  const [editStatus, setEditStatus] = useState<ContentStatus>('idea');
  const [editUrl, setEditUrl] = useState('');
  const [editContact, setEditContact] = useState('');

  async function createNoteAndOptionallyEdit(openAiStudio: boolean) {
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
          status: openAiStudio ? 'editing' : status,
          source_text: sourceText.trim() || null,
          source_url: sourceUrl.trim() || null,
          contact_person: contactPerson.trim() || null,
          scheduled_date:
            !openAiStudio && (status === 'scheduled' || status === 'published')
              ? selectedDate
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu Takenote.');
        return;
      }

      updateDraft({
        title: '',
        sourceText: '',
        sourceUrl: '',
        contactPerson: '',
        type: 'post',
        status: 'idea',
      });

      if (openAiStudio && data.content?.id != null) {
        router.push(`/ai-studio?id=${encodeURIComponent(String(data.content.id))}`);
        return;
      }

      await onRefresh(data.warningMessage || 'Đã lưu ý tưởng vào Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu Takenote.');
    } finally {
      setSavingNew(false);
    }
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    await createNoteAndOptionallyEdit(false);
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
        setErrorMsg(data.error || 'Không thể cập nhật.');
        return false;
      }
      await onRefresh(successMsg);
      return true;
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật.');
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssignSlot(item: Content, slot: GoldenSlot) {
    const nextStatus: ContentStatus = item.status === 'idea' ? 'scheduled' : item.status;
    await handlePatch(
      item.id,
      {
        scheduled_date: selectedDate,
        scheduled_slot: slot,
        status: nextStatus,
      },
      `Đã gắn "${item.title}" vào khung ${slot} (${selectedDate}).`
    );
  }

  function startEdit(item: Content) {
    setEditingId(String(item.id));
    setEditTitle(item.title);
    setEditText(item.source_text ?? item.caption_final ?? '');
    setEditType(item.type);
    setEditStatus(item.status);
    setEditUrl(item.source_url ?? '');
    setEditContact(item.contact_person ?? '');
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
        source_text: editText.trim() || null,
        source_url: editUrl.trim() || null,
        contact_person: editContact.trim() || null,
      },
      'Đã cập nhật Takenote.'
    );
    if (ok) {
      setEditingId(null);
    }
  }

  async function handleDelete(id: Content['id']) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${key}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể xóa Takenote.');
        return;
      }
      setConfirmDeleteId(null);
      await onRefresh('Đã xóa Takenote.');
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa.');
    } finally {
      setBusyId(null);
    }
  }

  const filteredItems = items.filter((item) => {
    if (filter === 'active') return item.status !== 'published';
    if (filter === 'all') return true;
    return item.status === filter;
  });

  const activeCount = items.filter((i) => i.status !== 'published').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4]">
            <NotebookPen className="h-4 w-4" />
          </div>
          <h2 className="text-base font-bold text-[#2D2328]">Takenote nhanh</h2>
        </div>

        {hasFormDraft ? (
          <button
            type="button"
            onClick={() => {
              clearDraft();
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#7A636E] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Xóa nháp</span>
          </button>
        ) : null}
      </div>

      {errorMsg ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700"
            aria-label="Đóng thông báo lỗi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Form Takenote nhanh */}
      <form
        onSubmit={handleCreateNote}
        className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => updateDraft({ title: e.target.value })}
              placeholder="Tiêu đề ngắn / ý tưởng cần nhắc..."
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
              <button
                type="button"
                onClick={() => updateDraft({ type: 'post' })}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  type === 'post'
                    ? 'bg-[#E87AA4] text-white'
                    : 'text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                Post
              </button>
              <button
                type="button"
                onClick={() => updateDraft({ type: 'story' })}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  type === 'story'
                    ? 'bg-[#E87AA4] text-white'
                    : 'text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                Story
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Trạng thái Takenote"
              value={status}
              onChange={(e) => updateDraft({ status: e.target.value as ContentStatus })}
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            >
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-12">
            <textarea
              rows={2}
              value={sourceText}
              onChange={(e) => updateDraft({ sourceText: e.target.value })}
              placeholder="Nội dung ghi chú, thông tin sự kiện, ý chính..."
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => updateDraft({ sourceUrl: e.target.value })}
              placeholder="Link gốc (nếu có)"
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => updateDraft({ contactPerson: e.target.value })}
              placeholder="Đầu mối liên hệ (Khoa / Phòng / SĐT)"
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 md:col-span-4">
            <button
              type="submit"
              disabled={savingNew || !title.trim()}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] transition hover:bg-[#FCEAF0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingNew ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5 text-[#E87AA4]" />
              )}
              <span>Lưu ý tưởng</span>
            </button>
            <button
              type="button"
              disabled={savingNew || !title.trim()}
              onClick={() => createNoteAndOptionallyEdit(true)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#E87AA4] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>AI Biên tập ngay</span>
            </button>
          </div>
        </div>
      </form>

      {/* Danh sách Takenote đang xử lý */}
      <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5DDE5] pb-3">
          <h3 className="text-sm font-bold text-[#2D2328]">
            Takenote đang xử lý ({activeCount})
          </h3>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateDraft({ filter: 'active' })}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                filter === 'active'
                  ? 'bg-[#E87AA4] text-white'
                  : 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5] hover:bg-[#FCEAF0]'
              }`}
            >
              Đang xử lý
            </button>
            <button
              type="button"
              onClick={() => updateDraft({ filter: 'all' })}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                filter === 'all'
                  ? 'bg-[#E87AA4] text-white'
                  : 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5] hover:bg-[#FCEAF0]'
              }`}
            >
              Tất cả ({items.length})
            </button>
            {STATUS_ORDER.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => updateDraft({ filter: st })}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  filter === st
                    ? 'bg-[#E87AA4] text-white'
                    : 'bg-[#FFF8FA] text-[#7A636E] ring-1 ring-[#F5DDE5] hover:bg-[#FCEAF0]'
                }`}
              >
                {STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#7A636E]">
            Chưa có Takenote nào trong mục này.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#F5DDE5]">
            {filteredItems.map((item) => {
              const key = String(item.id);
              const isBusy = busyId === key;
              const isEditing = editingId === key;
              const isStory = item.type === 'story';
              const isConfirmDelete = confirmDeleteId === key;
              const noteBody = item.source_text || item.caption_final;

              if (isEditing) {
                return (
                  <div key={key} className="space-y-2.5 py-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-sm font-medium text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none sm:col-span-6"
                      />
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as ContentType)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328] sm:col-span-3"
                      >
                        <option value="post">Post</option>
                        <option value="story">Story</option>
                      </select>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ContentStatus)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328] sm:col-span-3"
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows={2}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      placeholder="Nội dung ghi chú..."
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                    />

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        placeholder="Link gốc"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editContact}
                        onChange={(e) => setEditContact(e.target.value)}
                        placeholder="Đầu mối liên hệ"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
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
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592] disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        <span>Lưu</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={key}
                  className="flex flex-col gap-2.5 py-3.5 first:pt-1 last:pb-1 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          isStory ? 'bg-[#FCEAF0] text-[#B83B6E]' : 'bg-[#2D2328] text-white'
                        }`}
                      >
                        {isStory ? (
                          <Sparkles className="h-2.5 w-2.5" />
                        ) : (
                          <FileText className="h-2.5 w-2.5" />
                        )}
                        {isStory ? 'Story' : 'Post'}
                      </span>

                      <h4 className="text-sm font-semibold text-[#2D2328]">{item.title}</h4>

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
                          Có nhắc hẹn
                        </span>
                      ) : null}

                      {item.scheduled_date ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8FA] px-2 py-0.5 text-[11px] font-medium text-[#7A636E] ring-1 ring-[#F5DDE5]">
                          <Clock className="h-3 w-3 text-[#E87AA4]" />
                          {item.scheduled_date}
                          {item.scheduled_slot ? ` · ${item.scheduled_slot}` : ''}
                        </span>
                      ) : null}
                    </div>

                    {noteBody ? (
                      <p className="line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-[#7A636E]">
                        {noteBody}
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

                  {/* Thao tác nhanh: đổi trạng thái, gắn giờ vàng, sửa, xóa */}
                  <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                    {/* Gắn nhanh vào 4 khung giờ vàng của ngày đang chọn */}
                    <div
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1"
                      title={`Gắn vào khung giờ ngày ${selectedDate}`}
                    >
                      {GOLDEN_SLOTS.map((slot) => {
                        const isAssignedHere =
                          item.scheduled_date === selectedDate && item.scheduled_slot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAssignSlot(item, slot)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                              isAssignedHere
                                ? 'bg-[#E87AA4] text-white'
                                : 'text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#B83B6E]'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>

                    {/* Đổi trạng thái */}
                    <select
                      aria-label={`Trạng thái của ${item.title}`}
                      value={item.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        handlePatch(
                          item.id,
                          { status: e.target.value as ContentStatus },
                          `Đã chuyển sang "${STATUS_LABELS[e.target.value as ContentStatus]}".`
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

                    {/* Mở sửa tiếp ở AI Studio */}
                    {item.status !== 'published' ? (
                      <Link
                        href={`/ai-studio?id=${encodeURIComponent(key)}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] transition hover:bg-[#F7DCE6]"
                      >
                        <Zap className="h-3 w-3" />
                        <span>Biên tập ngay</span>
                      </Link>
                    ) : null}

                    {/* Đặt nhắc hẹn */}
                    {onOpenReminder ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onOpenReminder(item)}
                        title="Đặt nhắc hẹn & ưu tiên"
                        className={`rounded-xl border p-1.5 transition ${
                          item.reminder_at || (item.priority && item.priority !== 'normal')
                            ? 'border-[#F5C6D7] bg-[#FCEAF0] text-[#B83B6E]'
                            : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#B83B6E]'
                        }`}
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {/* Sửa */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(item)}
                      aria-label="Sửa Takenote"
                      className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] transition hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {/* Xóa (2 bước xác nhận gọn) */}
                    {isConfirmDelete ? (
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
                        aria-label="Xóa Takenote"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
