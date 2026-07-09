import type { ExpensePost } from './types';

export const followers = [
  { id: 'mai', name: 'Mai', handle: '@mai', color: '#ff8fab' },
  { id: 'linh', name: 'Linh', handle: '@linh', color: '#77c6ff' },
  { id: 'minh', name: 'Minh', handle: '@minh', color: '#94d82d' },
  { id: 'bao', name: 'Bao', handle: '@bao', color: '#ffd43b' },
];

export const formatVnd = (value: number) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);

export const todayInputValue = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const localDate = new Date(now.getTime() - offset * 60_000);
  return localDate.toISOString().slice(0, 10);
};

export const isHiddenFromFriends = (post: ExpensePost, now = new Date()) => {
  const purchased = new Date(`${post.purchaseDate}T00:00:00`);
  const expiry = new Date(purchased);
  expiry.setFullYear(expiry.getFullYear() + 1);
  return expiry < now;
};

export const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export const monthKeyFromInput = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  return monthKey(date);
};

export const monthLabel = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
};

export const shiftMonth = (key: string, amount: number) => {
  const [year, month] = key.split('-').map(Number);
  return monthKey(new Date(year, month - 1 + amount, 1));
};

export const readImageAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
