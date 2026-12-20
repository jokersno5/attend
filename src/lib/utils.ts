import type { AttendanceStatus, EventCategory } from './supabase';

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: '出席',
  absent: '欠席',
  undecided: '未定',
};

export const STATUS_COLORS: Record<AttendanceStatus, { bg: string; text: string; border: string; dot: string }> = {
  present: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  absent: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', dot: 'bg-red-500' },
  undecided: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-400', dot: 'bg-blue-500' },
};

export const STATUS_ORDER: AttendanceStatus[] = ['present', 'undecided', 'absent'];

const CATEGORY_COLOR_MAP: Record<string, string> = {
  navy: 'bg-navy-100 text-navy-700',
  blue: 'bg-blue-100 text-blue-700',
  slate: 'bg-slate-100 text-slate-600',
  purple: 'bg-purple-100 text-purple-700',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-700',
  teal: 'bg-teal-100 text-teal-700',
};

const DEFAULT_CATEGORY_COLOR = 'bg-slate-100 text-slate-600';

export function categoryColorClass(categories: EventCategory[], typeName: string): string {
  const cat = categories.find((c) => c.name === typeName);
  if (!cat) return DEFAULT_CATEGORY_COLOR;
  return CATEGORY_COLOR_MAP[cat.color] ?? DEFAULT_CATEGORY_COLOR;
}

export function categoryLabel(categories: EventCategory[], typeName: string): string {
  const cat = categories.find((c) => c.name === typeName);
  return cat?.name ?? typeName;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${days[d.getDay()]})`;
}

export function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatDateTime(dateStr: string): string {
  return `${formatDate(dateStr)} ${formatTime(dateStr)}`;
}

export function isUpcoming(dateStr: string): boolean {
  return new Date(dateStr).getTime() >= Date.now();
}

export function toLocalDateTimeInput(dateStr: string): string {
  const d = new Date(dateStr);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

