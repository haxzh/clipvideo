'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  History,
  Sliders,
  HelpCircle,
  Sparkles,
  Trash2,
  Plus,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import LazySplitter from '@/components/splitter/LazySplitter';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  clearLocalSplitHistory,
  getLocalPresets,
  getLocalSplitHistory,
  saveLocalPresets,
} from '@/lib/local-storage';
import { formatBytes, formatDate, formatDuration } from '@/lib/utils';
import type { PlanRecord, SplitHistoryEntry, SplitPreset } from '@/lib/types';

interface DashboardClientProps {
  userName: string;
  plan: PlanRecord;
  usedClipsToday: number;
}

export default function DashboardClient({
  userName,
  plan,
  usedClipsToday,
}: DashboardClientProps) {
  const [tab, setTab] = useState<'overview' | 'history' | 'presets' | 'help'>('overview');
  const [history, setHistory] = useState<SplitHistoryEntry[]>(() => getLocalSplitHistory());
  const [presets, setPresets] = useState<SplitPreset[]>(() => getLocalPresets());
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetSeconds, setNewPresetSeconds] = useState('60');
  const [newPresetPattern, setNewPresetPattern] = useState('{name}_clip_{index}');

  function addPreset(e: React.FormEvent) {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    const next: SplitPreset = {
      id: `preset-${Date.now()}`,
      name: newPresetName.trim(),
      clipLengthSeconds: Math.max(5, Number(newPresetSeconds) || 60),
      mode: 'fast',
      namingPattern: newPresetPattern.trim() || '{name}_clip_{index}',
      createdAt: new Date().toISOString(),
    };
    const updated = [next, ...presets];
    setPresets(updated);
    saveLocalPresets(updated);
    setNewPresetName('');
  }

  function removePreset(id: string) {
    const updated = presets.filter((p) => p.id !== id);
    setPresets(updated);
    saveLocalPresets(updated);
  }

  const tabs = [
    { id: 'overview', label: 'Overview & Splitter', icon: LayoutDashboard },
    { id: 'history', label: 'Local History', icon: History },
    { id: 'presets', label: 'Presets', icon: Sliders },
    { id: 'help', label: 'Help', icon: HelpCircle },
  ] as const;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">
            Welcome back, {userName}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="default" className="px-3 py-1">
            {plan.name} Plan
          </Badge>
          {plan.id === 'free' && (
            <Button asChild size="sm">
              <Link href="/billing">
                <Sparkles className="h-3.5 w-3.5" /> Upgrade to Pro
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Active Plan</p>
              <p className="mt-2 font-display text-2xl font-bold">{plan.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Max file: {formatBytes(plan.limits.maxFileSizeBytes, 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Clips Today</p>
              <p className="mt-2 font-display text-2xl font-bold">
                {usedClipsToday}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  / {plan.limits.dailyClipLimit > 10000 ? '∞' : plan.limits.dailyClipLimit}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Resets daily at midnight UTC</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Local Splits Logged</p>
              <p className="mt-2 font-display text-2xl font-bold">{history.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">Stored only in this browser</p>
            </div>
          </div>

          <LazySplitter planLimits={plan.limits} planName={plan.name} isLoggedIn />
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold">Local Split History</h2>
              <p className="text-xs text-muted-foreground">
                Metadata only (filename, clip count, duration) stored in your browser. Videos are never uploaded.
              </p>
            </div>
            {history.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearLocalSplitHistory();
                  setHistory([]);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear history
              </Button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No local splits recorded yet. Split a video on the Overview tab to see it here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-3 pr-4">File</th>
                    <th className="py-3 pr-4">Size</th>
                    <th className="py-3 pr-4">Clips</th>
                    <th className="py-3 pr-4">Mode</th>
                    <th className="py-3 pr-4">Time</th>
                    <th className="py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="max-w-[220px] truncate py-3 pr-4 font-medium">{h.fileName}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{formatBytes(h.fileSizeBytes)}</td>
                      <td className="py-3 pr-4">
                        {h.clipCount} × {formatDuration(h.clipLengthSeconds)}
                      </td>
                      <td className="py-3 pr-4 capitalize">{h.mode}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{(h.elapsedMs / 1000).toFixed(1)}s</td>
                      <td className="py-3 text-muted-foreground">{formatDate(h.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'presets' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={addPreset}
            className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-5"
          >
            <h2 className="font-display text-xl font-bold">New Preset</h2>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Preset Name</label>
              <Input
                required
                placeholder="Podcast Reels (45s)"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Clip Length (seconds)</label>
              <Input
                type="number"
                min={5}
                max={3600}
                value={newPresetSeconds}
                onChange={(e) => setNewPresetSeconds(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Naming Pattern</label>
              <Input
                value={newPresetPattern}
                onChange={(e) => setNewPresetPattern(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" /> Save Preset
            </Button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {presets.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-2xl border border-border bg-card p-5"
              >
                <div>
                  <p className="font-display font-bold">{p.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.clipLengthSeconds}s · {p.mode} · <span className="font-mono">{p.namingPattern}</span>
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => removePreset(p.id)} aria-label="Delete preset">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'help' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-display text-lg font-bold">Privacy Guarantee</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Cutline processes every video inside your browser using WebAssembly. Neither your source video nor your exported clips ever touch our servers.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <Scissors className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-display text-lg font-bold">Need Support?</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Have a billing or codec question? Visit our <Link href="/contact" className="text-primary underline">Contact page</Link> or <Link href="/faq" className="text-primary underline">FAQ</Link>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
