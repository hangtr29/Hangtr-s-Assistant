'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { StyleSample } from '@/lib/db';
import { usePersistedDraft } from '@/lib/use-persisted-draft';

interface StyleSampleDraft extends Record<string, unknown> {
  title: string;
  content: string;
  engagement_note: string;
  is_active: boolean;
}

const INITIAL_DRAFT: StyleSampleDraft = {
  title: '',
  content: '',
  engagement_note: '',
  is_active: true,
};

const STORAGE_KEY = 'hangtr_draft_style_samples_v1';

export function StyleMetricsClient() {
  const {
    value: draft,
    updateDraft,
    clearDraft,
  } = usePersistedDraft<StyleSampleDraft>(STORAGE_KEY, INITIAL_DRAFT, { debounceMs: 300 });

  const [samples, setSamples] = useState<StyleSample[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingNew, setSavingNew] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Inline edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editNote, setEditNote] = useState('');

  const fetchSamples = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/style-samples', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể tải kho mẫu văn phong từ Neon.');
        return;
      }
      setSamples(Array.isArray(data.samples) ? (data.samples as StyleSample[]) : []);
    } catch {
      setErrorMsg('Lỗi kết nối tới API /api/style-samples.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSamples();
  }, [fetchSamples]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const hasDraft = Boolean(
    draft.title.trim() || draft.content.trim() || draft.engagement_note.trim()
  );

  const activeCount = samples.filter((s) => s.is_active).length;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.content.trim() || savingNew) return;
    setSavingNew(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/style-samples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title.trim(),
          content: draft.content.trim(),
          engagement_note: draft.engagement_note.trim() || null,
          is_active: draft.is_active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu mẫu văn phong.');
        return;
      }
      clearDraft();
      await fetchSamples();
      setToast('Đã lưu mẫu văn phong vào Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu mẫu văn phong.');
    } finally {
      setSavingNew(false);
    }
  }

  async function handlePatch(
    id: StyleSample['id'],
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/style-samples/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể cập nhật mẫu văn phong.');
        return false;
      }
      await fetchSamples();
      setToast(successMsg);
      return true;
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật.');
      return false;
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(sample: StyleSample) {
    setEditingId(String(sample.id));
    setEditTitle(sample.title);
    setEditContent(sample.content);
    setEditNote(sample.engagement_note ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
  }

  async function handleSaveEdit(sample: StyleSample) {
    if (!editTitle.trim() || !editContent.trim()) {
      setErrorMsg('Tiêu đề và nội dung mẫu không được để trống.');
      return;
    }
    const ok = await handlePatch(
      sample.id,
      {
        title: editTitle.trim(),
        content: editContent.trim(),
        engagement_note: editNote.trim() || null,
      },
      `Đã cập nhật mẫu "${editTitle.trim()}" trên Neon.`
    );
    if (ok) setEditingId(null);
  }

  async function handleDelete(id: StyleSample['id']) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/style-samples/${key}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể xóa mẫu văn phong.');
        return;
      }
      setConfirmDeleteId(null);
      await fetchSamples();
      setToast('Đã xóa mẫu văn phong khỏi Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2D2328]">Văn phong &amp; Hiệu quả</h1>
            <p className="text-xs text-[#7A636E]">
              Quản lý <code className="font-semibold">style_samples</code> trên Neon ({activeCount}{' '}
              mẫu đang bật cho AI Studio)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchSamples}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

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

      {/* Form thêm mẫu văn phong */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#2D2328]">Lưu bài hay (Kho văn phong chuẩn BDU)</h2>
          {hasDraft ? (
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Xóa nháp</span>
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={draft.title}
            onChange={(e) => updateDraft({ title: e.target.value })}
            placeholder="Tiêu đề mẫu (VD: Thông báo sự kiện cấp Trường — giọng trang trọng)"
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none sm:col-span-7"
          />
          <input
            type="text"
            value={draft.engagement_note}
            onChange={(e) => updateDraft({ engagement_note: e.target.value })}
            placeholder="Ghi chú hiệu quả (VD: 1.2k likes, nhiều share)"
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none sm:col-span-5"
          />
          <textarea
            rows={4}
            required
            value={draft.content}
            onChange={(e) => updateDraft({ content: e.target.value })}
            placeholder="Dán bài viết mẫu chuẩn giọng điệu Fanpage ĐH Bình Dương..."
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2.5 text-sm leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none sm:col-span-12"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D2328]">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(e) => updateDraft({ is_active: e.target.checked })}
              className="h-4 w-4 rounded border-[#F5DDE5] accent-[#E87AA4]"
            />
            <span>Bật làm mẫu few-shot cho AI Studio ngay</span>
          </label>

          <button
            type="submit"
            disabled={savingNew || !draft.title.trim() || !draft.content.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-50"
          >
            {savingNew ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Lưu mẫu văn phong</span>
          </button>
        </div>
      </form>

      {/* Danh sách mẫu văn phong */}
      <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
        <h2 className="border-b border-[#F5DDE5] pb-3 text-sm font-bold text-[#2D2328]">
          Kho mẫu văn phong ({samples.length})
        </h2>

        {loading && samples.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Đang tải kho văn phong từ Neon...
          </div>
        ) : samples.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Chưa có bài mẫu nào. Thêm mẫu để AI Studio học đúng giọng điệu Fanpage BDU.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#F5DDE5]">
            {samples.map((sample) => {
              const key = String(sample.id);
              const isBusy = busyId === key;
              const isEditing = editingId === key;

              if (isEditing) {
                return (
                  <div key={key} className="space-y-2.5 py-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-sm font-medium"
                      />
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Ghi chú hiệu quả"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs"
                      />
                    </div>
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs leading-relaxed"
                    />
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
                        onClick={() => handleSaveEdit(sample)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592]"
                      >
                        {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        <span>Lưu Neon</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={key}
                  className="flex flex-col gap-2.5 py-3.5 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#2D2328]">{sample.title}</h3>
                      {sample.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAF0] px-2 py-0.5 text-[10px] font-semibold text-[#B83B6E]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Đang dùng cho AI
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#F8F3F5] px-2 py-0.5 text-[10px] font-medium text-[#7A636E]">
                          Đang tắt
                        </span>
                      )}
                      {sample.engagement_note ? (
                        <span className="text-[11px] text-[#7A636E]">
                          • {sample.engagement_note}
                        </span>
                      ) : null}
                    </div>
                    <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-[#7A636E]">
                      {sample.content}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                    <Link
                      href={`/ai-studio?style_sample_id=${encodeURIComponent(key)}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Dùng làm mẫu biên tập</span>
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handlePatch(
                          sample.id,
                          { is_active: !sample.is_active },
                          sample.is_active
                            ? `Đã tắt mẫu "${sample.title}".`
                            : `Đã bật mẫu "${sample.title}" cho AI Studio.`
                        )
                      }
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        sample.is_active
                          ? 'border-[#F5C6D7] bg-[#FCEAF0] text-[#B83B6E] hover:bg-[#F7DCE6]'
                          : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0]'
                      }`}
                    >
                      {sample.is_active ? 'Tắt mẫu' : 'Bật cho AI'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(sample)}
                      aria-label="Sửa mẫu"
                      className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === key ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(sample.id)}
                        className="rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Xóa?
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(key)}
                        aria-label="Xóa mẫu"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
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
    </div>
  );
}
