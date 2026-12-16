import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Container, Header, Nav, NavLink, useNavigate, useOutlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { CheckCircle, XCircle, Plus, Eye, Search, Trash, Download, Folder, Settings, Help, Clock, Timer, Shield, Sun, Moon, Palette, Music, Note, Layer, BarChart, Grid, Cpu, Zap, Info, FileText, Image, Music2, Layout, FolderOpen } from 'lucide-react';

// Core components will be imported from sub-components
import Dashboard from '@/pages/Dashboard';
import NewSplit from '@/pages/NewSplit';
import Queue from '@/pages/Queue';
import Library from '@/pages/Library';
import Presets from '@/pages/Presets';
import SettingsPage from '@/pages/Settings';
import HelpShortcuts from '@/pages/HelpShortcuts';

const App: React.FC = () => {
  const [theme, setTheme] = useState<'dark' | 'light' | 'system'>('dark');
  const [accentColor, setAccentColor] = useState<'electric-blue' | 'purple' | 'green' | 'cyan' | 'orange' | 'red'>('electric-blue');
  const navigate = useNavigate();

  // Theme toggle logic
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    const applyTheme = (theme: 'dark' | 'light') => {
      if (theme === 'dark') {
        root.setAttribute('data-theme', 'dark');
        root.style.setProperty('--color-paper', 'oklch(14% 0.048 264)');
        root.style.setProperty('--color-ink', 'oklch(95% 0.016 250)');
      } else {
        root.setAttribute('data-theme', 'light');
        root.style.setProperty('--color-paper', 'oklch(96% 0.008 90)');
        root.style.setProperty('--color-ink', 'oklch(20% 0.04 260)');
      }
    };

    if (theme === 'system') {
      applyTheme(prefersDark ? 'dark' : 'light');
    } else {
      applyTheme(theme);
    }

    const handleChange = (e: MediaQueryListEvent) => {
      applyTheme(e.matches ? 'dark' : 'light');
    };
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (listeners) mq.addEventListener('change', handleChange);

    return () => mq.removeEventListener('change', handleChange);
  }, [theme]);

  // Accent color CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const accentMap: Record<string, string> = {
      'electric-blue': 'oklch(80% 0.11 230)',
      purple: 'oklch(72% 0.2 265)',
      green: 'oklch(76% 0.18 145)',
      cyan: 'oklch(72% 0.2 180)',
      orange: 'oklch(64% 0.24 30)',
      red: 'oklch(68% 0.28 15)',
    };
    const color = accentMap[accentColor] || accentMap['electric-blue'];
    root.style.setProperty('--color-accent', color);
    root.style.setProperty('--color-accent-ink', 'oklch(16% 0.05 264)');
  }, [accentColor]);

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] antialiased">
        {/* Theme toggle in header */}
        <div className="fixed top-0 right-0 m-4 z-50">
          <button
            onClick={() => setTheme(t => (t === 'system' ? 'dark' : t === 'dark' ? 'light' : 'system'))}
            className="rounded-full p-2 transition-colors hover:bg-muted/50"
            aria-label="Toggle theme"
          >
            {theme === 'system' ? (
              <Sun className="w-4 h-4" />
            ) : theme === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Accent color selector */}
        <div className="fixed top-0 right-0 m-4 mt-8 z-50 hidden sm:block">
          <div className="space-x-1">
            <button
              onClick={() => setAccentColor('electric-blue')}
              className={`rounded-md p-1.5 ${accentColor === 'electric-blue' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Electric blue accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </button>
            <button
              onClick={() => setAccentColor('purple')}
              className={`rounded-md p-1.5 ${accentColor === 'purple' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Purple accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7h20l8 8-8 8H2l8-8H12z" />
              </svg>
            </button>
            <button
              onClick={() => setAccentColor('green')}
              className={`rounded-md p-1.5 ${accentColor === 'green' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Green accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 12l2-2L12 8l2 2-4 3.5 4 3.5-2 2z" />
              </svg>
            </button>
            <button
              onClick={() => setAccentColor('cyan')}
              className={`rounded-md p-1.5 ${accentColor === 'cyan' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Cyan accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7h20L12 2zM2 12l10 5 10-5M2 17l10 5 10-5" />
              </svg>
            </button>
            <button
              onClick={() => setAccentColor('orange')}
              className={`rounded-md p-1.5 ${accentColor === 'orange' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Orange accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7h20l8 8-8 8H2l8-8z" />
              </svg>
            </button>
            <button
              onClick={() => setAccentColor('red')}
              className={`rounded-md p-1.5 ${accentColor === 'red' ? 'bg-primary-600 text-primary-100' : 'hover:bg-accent/20'} transition-colors`}
              aria-label="Red accent"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7h20l8 8-8 8H2l8-8zM2 12l10 5 10-5M2 17l10 5 10-5" />
              </svg>
            </button>
          </div>
        </div>

        {/* Main application */}
        <div className="min-h-screen">
          {/* Header */}
          <header className="border-b rounded-2xl bg-[var(--color-paper-2)]/80 backdrop-blurxl sticky top-0 z-40">
            <Container className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 max-w-7xl mx-auto">
              <h1 className="text-2xl font-bold tracking-tight">
                <span className="text-[var(--color-accent)]">ClipForge</span> Pro
              </h1>

              <nav className="hidden sm:flex items-center gap-6">
                <NavLink
                  to="/"
                  className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-[var(--color-accent)]' : 'text-muted-foreground'} hover:text-[var(--color-accent)] transition-colors`}
                  aria-current="page"
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to="/new-split"
                  className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-[var(--color-accent)]' : 'text-muted-foreground'} hover:text-[var(--color-accent)] transition-colors`}
                >
                  New Split
                </NavLink>
                <NavLink
                  to="/queue"
                  className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-[var(--color-accent)]' : 'text-muted-foreground'} hover:text-[var(--color-accent)] transition-colors`}
                >
                  Queue
                </NavLink>
                <NavLink
                  to="/library"
                  className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-[var(--color-accent)]' : 'text-muted-foreground'} hover:text-[var(--color-accent)] transition-colors`}
                >
                  Library
                </NavLink>
              </nav>

              {/* Right actions */}
              <div className="flex items-center gap-3">
                {/* Settings button */}
                <button
                  onClick={() => navigate('/settings')}
                  className="rounded-md p-2 transition-colors hover:bg-muted/50"
                  aria-label="Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {/* Help button */}
                <button
                  onClick={() => navigate('/help')}
                  className="rounded-md p-2 transition-colors hover:bg-muted/50"
                  aria-label="Help and shortcuts"
                >
                  <Help className="w-4 h-4" />
                </button>
              </div>
            </Container>
          </header>

          {/* Main content area */}
          <main className="flex-1 px-4 py-6 max-w-7xl mx-auto">
            <Container className="prose lg:prose-xl">
              <Outlet />
            </Container>
          </main>

          {/* Footer */}
          <footer className="border-t rounded-2xl bg-[var(--color-paper-2)]/80 backdrop-blurxl mt-6 pt-6 text-sm text-muted-foreground">
            <Container>
              <p className="text-center">
                <span>ClipForge Pro</span> — Local video splitting • All processing stays on your computer
              </p>
            </Container>
          </footer>
        </div>

        {/* Toast container */}
        <div id="toast-container" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
          {/* Toasts rendered by components */}
        </div>
      </body>
    </html>
  );
};

export default App;