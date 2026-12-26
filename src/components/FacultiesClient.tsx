'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import type { Faculty } from '@/lib/db';
import { usePersistedDraft } from '@/lib/use-persisted-draft';

interface FacultyFormDraft extends Record<string, unknown> {
  name: string;
  fanpage_url: string;
  contact_name: string;
  contact_phone: string;
  notes: string;
}

const INITIAL_DRAFT: FacultyFormDraft = {
  name: '',
  fanpage_url: '',
  contact_name: '',
  contact_phone: '',
  notes: '',
};

const STORAGE_KEY = 'hangtr_draft_faculties_v1';

function formatCheckedAt(iso: string | null): string {
  if (!iso) return 'Chưa check';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function isCheckedToday(iso: string | null): boolean {
  if (!iso) return false;
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(new Date(iso)) === fmt.format(new Date());
  } catch {
    return false;
  }
}

export function FacultiesClient() {
  const router = useRouter();
  const {
    value: draft,
    updateDraft,
    clearDraft,
  } = usePersistedDraft<FacultyFormDraft>(STORAGE_KEY, INITIAL_DRAFT, { debounceMs: 300 });

  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingNew, setSavingNew] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [createFormOpen, setCreateFormOpen] = useState(false);

  // Quick-extract form ("⚡ Khai thác tin mới") per faculty
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [extractTitle, setExtractTitle] = useState('');
  const [extractUrl, setExtractUrl] = useState('');
  const [extractText, setExtractText] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editContactName, setEditContactName] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const fetchFaculties = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/faculties', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể tải danh sách Khoa từ Neon.');
        return;
      }
      setFaculties(Array.isArray(data.faculties) ? (data.faculties as Faculty[]) : []);
    } catch {
      setErrorMsg('Lỗi kết nối tới API /api/faculties.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFaculties();
  }, [fetchFaculties]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const hasDraft = Boolean(
    draft.name.trim() ||
      draft.fanpage_url.trim() ||
      draft.contact_name.trim() ||
      draft.contact_phone.trim() ||
      draft.notes.trim()
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim() || savingNew) return;
    setSavingNew(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/faculties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: draft.name.trim(),
          fanpage_url: draft.fanpage_url.trim() || null,
          contact_name: draft.contact_name.trim() || null,
          contact_phone: draft.contact_phone.trim() || null,
          notes: draft.notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể thêm Khoa mới.');
        return;
      }
      clearDraft();
      await fetchFaculties();
      setToast(`Đã thêm "${data.faculty?.name || draft.name.trim()}" vào Neon.`);
    } catch {
      setErrorMsg('Lỗi kết nối khi thêm Khoa.');
    } finally {
      setSavingNew(false);
    }
  }

  async function handlePatch(
    id: Faculty['id'],
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/faculties/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể cập nhật Khoa.');
        return false;
      }
      await fetchFaculties();
      setToast(successMsg);
      return true;
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật Khoa.');
      return false;
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(fac: Faculty) {
    setEditingId(String(fac.id));
    setEditName(fac.name);
    setEditUrl(fac.fanpage_url ?? '');
    setEditContactName(fac.contact_name ?? '');
    setEditContactPhone(fac.contact_phone ?? '');
    setEditNotes(fac.notes ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
  }

  async function handleSaveEdit(fac: Faculty) {
    if (!editName.trim()) {
      setErrorMsg('Tên Khoa không được để trống.');
      return;
    }
    const ok = await handlePatch(
      fac.id,
      {
        name: editName.trim(),
        fanpage_url: editUrl.trim() || null,
        contact_name: editContactName.trim() || null,
        contact_phone: editContactPhone.trim() || null,
        notes: editNotes.trim() || null,
      },
      `Đã cập nhật "${editName.trim()}" trên Neon.`
    );
    if (ok) setEditingId(null);
  }

  async function handleDelete(id: Faculty['id']) {
    const key = String(id);
    setBusyId(key);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/faculties/${key}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể xóa Khoa.');
        return;
      }
      setConfirmDeleteId(null);
      await fetchFaculties();
      setToast('Đã xóa Khoa khỏi Neon.');
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa Khoa.');
    } finally {
      setBusyId(null);
    }
  }

  function handleSendExtractToAi(fac: Faculty) {
    fetch(`/api/faculties/${String(fac.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markChecked: true }),
    }).catch(() => {});

    const params = new URLSearchParams({
      method: 'faculty',
      faculty_id: String(fac.id),
    });
    if (extractUrl.trim()) params.set('source_url', extractUrl.trim());
    if (extractTitle.trim()) params.set('title', extractTitle.trim());
    if (extractText.trim()) params.set('source_text', extractText.trim());

    router.push(`/ai-studio?${params.toString()}`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2D2328]">Fanpage Khoa &amp; Đầu mối</h1>
            <p className="text-xs text-[#7A636E]">
              Quản lý bảng <code className="font-semibold">faculties</code> trực tiếp trên Neon
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchFaculties}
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

      {/* Form thêm Khoa mới (mặc định thu gọn dropdown, bấm để xổ xuống) */}
      <div className="overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => setCreateFormOpen((prev) => !prev)}
            className="flex flex-1 items-center gap-2 text-left"
          >
            <Plus className="h-4 w-4 text-[#E87AA4]" />
            <h2 className="text-sm font-bold text-[#2D2328]">Thêm Khoa / Đơn vị trực thuộc</h2>
            {hasDraft && !createFormOpen ? (
              <span className="rounded-full bg-[#FCEAF0] px-2 py-0.5 text-[10px] font-semibold text-[#B83B6E]">
                Có nháp đang nhập
              </span>
            ) : null}
          </button>

          <div className="flex items-center gap-2">
            {hasDraft && createFormOpen ? (
              <button
                type="button"
                onClick={clearDraft}
                className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Xóa nháp</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setCreateFormOpen((prev) => !prev)}
              aria-expanded={createFormOpen}
              className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
            >
              <span>{createFormOpen ? 'Thu gọn' : 'Mở form'}</span>
              {createFormOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {createFormOpen ? (
          <form
            onSubmit={handleCreate}
            className="grid grid-cols-1 gap-3 border-t border-[#F5DDE5] p-4 md:grid-cols-12"
          >
            <input
              type="text"
              required
              value={draft.name}
              onChange={(e) => updateDraft({ name: e.target.value })}
              placeholder="Tên Khoa / Đơn vị (VD: Khoa Công nghệ thông tin)"
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-5"
            />
            <input
              type="url"
              value={draft.fanpage_url}
              onChange={(e) => updateDraft({ fanpage_url: e.target.value })}
              placeholder="Link Fanpage (https://facebook.com/...)"
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-4"
            />
            <input
              type="text"
              value={draft.contact_name}
              onChange={(e) => updateDraft({ contact_name: e.target.value })}
              placeholder="Đầu mối phụ trách"
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-3"
            />
            <input
              type="text"
              value={draft.contact_phone}
              onChange={(e) => updateDraft({ contact_phone: e.target.value })}
              placeholder="Số điện thoại / Zalo"
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-4"
            />
            <input
              type="text"
              value={draft.notes}
              onChange={(e) => updateDraft({ notes: e.target.value })}
              placeholder="Ghi chú (VD: hay đăng tin tuyển sinh chiều thứ 3)"
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none md:col-span-5"
            />
            <button
              type="submit"
              disabled={savingNew || !draft.name.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-50 md:col-span-3"
            >
              {savingNew ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Thêm Fanpage Khoa</span>
            </button>
          </form>
        ) : null}
      </div>

      {/* Danh sách Khoa */}
      <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
        <h2 className="border-b border-[#F5DDE5] pb-3 text-sm font-bold text-[#2D2328]">
          Danh sách đơn vị ({faculties.length})
        </h2>

        {loading && faculties.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Đang tải danh sách Khoa từ Neon...
          </div>
        ) : faculties.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A636E]">
            Chưa có Fanpage Khoa nào. Hãy thêm đơn vị đầu tiên ở form trên.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#F5DDE5]">
            {faculties.map((fac) => {
              const key = String(fac.id);
              const isBusy = busyId === key;
              const isEditing = editingId === key;

              if (isEditing) {
                return (
                  <div key={key} className="space-y-2.5 py-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Tên Khoa"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-sm font-medium"
                      />
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        placeholder="Link Fanpage"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={editContactName}
                        onChange={(e) => setEditContactName(e.target.value)}
                        placeholder="Đầu mối"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={editContactPhone}
                        onChange={(e) => setEditContactPhone(e.target.value)}
                        placeholder="Số điện thoại"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Ghi chú"
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs"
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
                        onClick={() => handleSaveEdit(fac)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592]"
                      >
                        {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        <span>Lưu Neon</span>
                      </button>
                    </div>
                  </div>
                );
              }

              const isExtracting = extractingId === key;

              return (
                <div key={key} className="space-y-2.5 py-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#2D2328]">{fac.name}</h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ring-1 ${
                          isCheckedToday(fac.last_checked_at)
                            ? 'bg-[#E9F8EF] font-semibold text-[#1E7A45] ring-[#C5EBD5]'
                            : 'bg-[#FFF8FA] text-[#7A636E] ring-[#F5DDE5]'
                        }`}
                      >
                        <Clock className="h-3 w-3 text-[#E87AA4]" />
                        {formatCheckedAt(fac.last_checked_at)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#7A636E]">
                      {fac.contact_name ? (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3 text-[#E87AA4]" />
                          {fac.contact_name}
                        </span>
                      ) : null}
                      {fac.contact_phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-[#E87AA4]" />
                          {fac.contact_phone}
                        </span>
                      ) : null}
                      {fac.fanpage_url ? (
                        <a
                          href={fac.fanpage_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#B83B6E] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Mở nhanh</span>
                        </a>
                      ) : null}
                    </div>

                    {fac.notes ? (
                      <p className="text-xs text-[#7A636E]">{fac.notes}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isExtracting) {
                          setExtractingId(null);
                        } else {
                          setExtractingId(key);
                          setExtractTitle('');
                          setExtractUrl(fac.fanpage_url ?? '');
                          setExtractText('');
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        isExtracting
                          ? 'border-[#E87AA4] bg-[#E87AA4] text-white'
                          : 'border-[#F5C6D7] bg-[#FCEAF0] text-[#B83B6E] hover:bg-[#F7DCE6]'
                      }`}
                    >
                      <Zap className="h-3 w-3" />
                      <span>Khai thác tin mới</span>
                    </button>

                    <Link
                      href={`/ai-studio?method=faculty&faculty_id=${encodeURIComponent(key)}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#B83B6E]"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>AI Studio</span>
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handlePatch(
                          fac.id,
                          { markChecked: true },
                          `Đã check hôm nay cho "${fac.name}".`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#C5EBD5] bg-[#E9F8EF] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E7A45] hover:bg-[#DCF4E6]"
                    >
                      <Check className="h-3 w-3" />
                      <span>Đã check hôm nay</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(fac)}
                      aria-label="Sửa Khoa"
                      className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === key ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(fac.id)}
                        className="rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Xóa?
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(key)}
                        aria-label="Xóa Khoa"
                        className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Form nhanh khai thác tin từ Khoa đẩy thẳng sang AI Studio */}
                {isExtracting ? (
                  <div className="space-y-2 rounded-xl border border-[#F5C6D7] bg-[#FFF8FA] p-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={extractTitle}
                        onChange={(e) => setExtractTitle(e.target.value)}
                        placeholder={`Tiêu đề tin nổi bật từ ${fac.name}...`}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                      />
                      <input
                        type="url"
                        value={extractUrl}
                        onChange={(e) => setExtractUrl(e.target.value)}
                        placeholder="Link bài viết gốc từ Fanpage Khoa"
                        className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={extractText}
                      onChange={(e) => setExtractText(e.target.value)}
                      placeholder="Dán tóm tắt hoặc toàn bộ nội dung bài hay từ Fanpage Khoa..."
                      className="w-full rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setExtractingId(null)}
                        className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A636E]"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendExtractToAi(fac)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E87AA4] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592]"
                      >
                        <span>Đưa vào AI Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
