'use client';

import type { SplitHistoryEntry, SplitPreset } from './types';

const HISTORY_KEY = 'cutline_split_history_v1';
const PRESETS_KEY = 'cutline_split_presets_v1';

const DEFAULT_PRESETS: SplitPreset[] = [
  {
    id: 'preset-reels',
    name: 'Instagram Reels (60s Fast)',
    clipLengthSeconds: 60,
    mode: 'fast',
    namingPattern: '{name}_reel_{index}',
    createdAt: new Date(0).toISOString(),
  },
  {
    id: 'preset-whatsapp',
    name: 'WhatsApp Status (30s Fast)',
    clipLengthSeconds: 30,
    mode: 'fast',
    namingPattern: '{name}_wa_{index}',
    createdAt: new Date(0).toISOString(),
  },
];

export function getLocalSplitHistory(): SplitHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as SplitHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function addLocalSplitHistory(entry: SplitHistoryEntry): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalSplitHistory();
    const updated = [entry, ...current].slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalSplitHistory(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(HISTORY_KEY);
}

export function getLocalPresets(): SplitPreset[] {
  if (typeof window === 'undefined') return DEFAULT_PRESETS;
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    return raw ? (JSON.parse(raw) as SplitPreset[]) : DEFAULT_PRESETS;
  } catch {
    return DEFAULT_PRESETS;
  }
}

export function saveLocalPresets(presets: SplitPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}
