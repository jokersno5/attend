import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { categoryColorClass } from '@/lib/utils';
import { X, Plus, Pencil, Loader as Loader2, Sparkles, Calendar, Clock, MapPin, Tag } from 'lucide-react';

type EventCategory = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
};

type Location = {
  id: string;
  name: string;
};

type TeamEvent = {
  id: string;
  title: string;
  type: string;
  event_date: string;
  end_time: string | null;
  meet_time: string | null;
  location: string | null;
  note: string | null;
};

type EventFormState = {
  title: string;
  type: string;
  date: string;
  startTime: string;
  endTime: string;
  meetTime: string;
  location: string;
  note: string;
};

function addHoursToTime(timeStr: string, hours: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + hours * 60;
  const nh = ((Math.floor(total / 60) % 24) + 24) % 24;
  const nm = ((total % 60) + 60) % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function combineDateTime(dateStr: string, timeStr: string): string {
  return new Date(`${dateStr}T${timeStr}`).toISOString();
}

function dateToLocalInput(isoStr: string): string {
  const d = new Date(isoStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function timeToLocalInput(isoStr: string): string {
  const d = new Date(isoStr);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

function TimeSelect({ value, onChange, ariaLabel }: { value: string; onChange: (v: string) => void; ariaLabel: string }) {
  const [h, m] = value.split(':');
  const minutes = MINUTE_OPTIONS.includes(m) ? MINUTE_OPTIONS : [...MINUTE_OPTIONS, m].sort();
  const selectClass = "w-full appearance-none px-1 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition cursor-pointer";
  return (
    <div className="flex gap-1">
      <select aria-label={`${ariaLabel}（時）`} value={h} onChange={(e) => onChange(`${e.target.value}:${m}`)} className={selectClass}>
        {HOUR_OPTIONS.map((hOpt) => <option key={hOpt} value={hOpt}>{hOpt}</option>)}
      </select>
      <select aria-label={`${ariaLabel}（分）`} value={m} onChange={(e) => onChange(`${h}:${e.target.value}`)} className={selectClass}>
        {minutes.map((mOpt) => <option key={mOpt} value={mOpt}>{mOpt}</option>)}
      </select>
    </div>
  );
}

function emptyForm(categories: EventCategory[]): EventFormState {
  return {
    title: '',
    type: categories[0]?.name ?? '',
    date: '',
    startTime: '09:00',
    endTime: '11:00',
    meetTime: '08:00',
    location: '',
    note: '',
  };
}

type EventModalProps = {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingEvent?: TeamEvent | null;
};

export default function EventModal({ open, onClose, onSaved, editingEvent }: EventModalProps) {
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [form, setForm] = useState<EventFormState>(emptyForm([]));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const loadMeta = useCallback(async () => {
    setLoadingMeta(true);
    const [{ data: catData }, { data: locData }] = await Promise.all([
      supabase.from('event_categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('locations').select('*').order('name', { ascending: true }),
    ]);
    setCategories((catData ?? []) as EventCategory[]);
    setLocations((locData ?? []) as Location[]);
    setLoadingMeta(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    loadMeta();
  }, [open, loadMeta]);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingEvent) {
      setForm({
        title: editingEvent.title,
        type: editingEvent.type,
        date: dateToLocalInput(editingEvent.event_date),
        startTime: timeToLocalInput(editingEvent.event_date),
        endTime: editingEvent.end_time ? timeToLocalInput(editingEvent.end_time) : addHoursToTime(timeToLocalInput(editingEvent.event_date), 2),
        meetTime: editingEvent.meet_time ? timeToLocalInput(editingEvent.meet_time) : addHoursToTime(timeToLocalInput(editingEvent.event_date), -1),
        location: editingEvent.location ?? '',
        note: editingEvent.note ?? '',
      });
    } else {
      setForm(emptyForm(categories));
    }
  }, [open, editingEvent, categories]);

  const handleStartTimeChange = (newStart: string) => {
    setForm((p) => ({
      ...p,
      startTime: newStart,
      endTime: addHoursToTime(newStart, 2),
      meetTime: addHoursToTime(newStart, -1),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.date) return;
    setSubmitting(true);

    const eventDate = combineDateTime(form.date, form.startTime);
    const endTime = combineDateTime(form.date, form.endTime);
    const meetTime = combineDateTime(form.date, form.meetTime);

    const payload = {
      title: form.title,
      type: form.type,
      event_date: eventDate,
      end_time: endTime,
      meet_time: meetTime,
      location: form.location || null,
      note: form.note || null,
    };

    if (editingEvent) {
      const { error } = await supabase.from('events').update(payload).eq('id', editingEvent.id);
      if (error) { setFormError(error.message); setSubmitting(false); return; }
    } else {
      const { error } = await supabase.from('events').insert(payload);
      if (error) { setFormError(error.message); setSubmitting(false); return; }
    }

    setSubmitting(false);
    onSaved();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center justify-between px-5 py-4 border-b border-slate-100 z-10">
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            {editingEvent ? <Pencil className="w-4 h-4 text-navy-600" /> : <Plus className="w-4 h-4 text-navy-600" />}
            {editingEvent ? '日程を編集' : '日程を追加'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loadingMeta ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 text-navy-600 animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {/* タイトル */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> タイトル
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="例: 練習試合 vs ○○町"
                  required
                  className="flex-1 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition"
                />
                <button
                  type="button"
                  onClick={() => {
                    const typeLabel = form.type ?? '';
                    const loc = form.location ?? '';
                    const autoTitle = loc ? `${typeLabel}@${loc}` : typeLabel;
                    setForm((p) => ({ ...p, title: autoTitle }));
                  }}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-navy-50 text-navy-700 text-xs font-bold rounded-lg border border-navy-200 hover:bg-navy-100 transition shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  自動入力
                </button>
              </div>
            </div>

            {/* 種類 — dropdown from event_categories */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1">
                <Tag className="w-3 h-3" /> 種類
              </label>
              {categories.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">カテゴリが登録されていません。先に「種類」タブから追加してください。</p>
              ) : (
                <div className="relative">
                  <select
                    value={form.type}
                    onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                    className="w-full appearance-none px-3 py-2.5 pr-9 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition cursor-pointer"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <span
                    className={`absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold pointer-events-none ${categoryColorClass(categories, form.type)}`}
                  >
                    {form.type}
                  </span>
                </div>
              )}
            </div>

            {/* 日付 */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">日付</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                required
                className="w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition"
              />
            </div>

            {/* 時間 */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1 flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" /> 開始
                </label>
                <TimeSelect value={form.startTime} onChange={handleStartTimeChange} ariaLabel="開始時間" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">終了</label>
                <TimeSelect value={form.endTime} onChange={(v) => setForm((p) => ({ ...p, endTime: v }))} ariaLabel="終了時間" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">集合</label>
                <TimeSelect value={form.meetTime} onChange={(v) => setForm((p) => ({ ...p, meetTime: v }))} ariaLabel="集合時間" />
              </div>
            </div>
            <p className="text-xs text-slate-400 -mt-2">終了・集合時間は開始から自動計算されます（変更可能）</p>

            {/* 場所 */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> 場所（任意）
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="例: ○○公園野球場"
                list="event-modal-location-list"
                className="w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition"
              />
              <datalist id="event-modal-location-list">
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.name} />
                ))}
              </datalist>
            </div>

            {/* メモ */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">メモ（任意）</label>
              <textarea
                value={form.note}
                onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="例: 集合は30分前にお願いします"
                rows={2}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-500/30 focus:border-navy-500 transition resize-none"
              />
            </div>

            {formError && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg bg-slate-100 text-slate-600 text-sm font-bold hover:bg-slate-200 transition"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-navy-600 text-white text-sm font-bold rounded-lg hover:bg-navy-700 transition disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : editingEvent ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingEvent ? '更新する' : '追加する'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
