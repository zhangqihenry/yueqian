import type { BatchType } from './api';

export const REPO_URL = 'https://github.com/zhangqihenry/yueqian';

export const TYPE_META: Record<BatchType, { label: string; action: string; done: string; tone: string }> = {
  read: { label: '阅读', action: '确认已阅', done: '已阅', tone: 'indigo' },
  study: { label: '学习', action: '确认已学习', done: '已学习', tone: 'ochre' },
  sign: { label: '签收', action: '确认签收', done: '已签收', tone: 'seal' },
};

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatDate(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatDateTime(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateParts(ms: number) {
  const d = new Date(ms);
  return { day: `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`, year: String(d.getFullYear()) };
}

export const cls = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');
