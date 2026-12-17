'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  CreditCard,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CutlineLogo } from '@/components/ui/Logo';

export interface NavbarUser {
  uid: string;
  email: string;
  displayName?: string;
  role?: 'user' | 'admin';
}

interface NavbarProps {
  user?: NavbarUser | null;
  announcement?: string | null;
}

const NAV_LINKS = [
  { href: '/features', label: 'Features' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/use-cases', label: 'Use cases' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/faq', label: 'FAQ' },
];

function subscribeScroll(callback: () => void) {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
}

export default function Navbar({ user: initialUser, announcement }: NavbarProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [user, setUser] = useState<NavbarUser | null | undefined>(initialUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const scrolled = useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 12,
    () => false
  );

  useEffect(() => {
    if (initialUser !== undefined) return;
    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
  }, [initialUser]);

  async function handleLogout() {
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined);
    setUser(null);
    setDropdownOpen(false);
    router.push('/');
    router.refresh();
  }

  const initials = (user?.displayName || user?.email || 'U').slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full bg-white">
      {announcement && (
        <div className="border-b border-border bg-tint px-4 py-2 text-center text-xs font-medium text-foreground">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            {announcement}
          </span>
        </div>
      )}

      <div
        className={`border-b border-border bg-white transition-shadow duration-200 ${
          scrolled ? 'shadow-soft-sm' : ''
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          {/* Left: Logo */}
          <div className="flex items-center md:flex-1">
            <CutlineLogo size="md" />
          </div>

          {/* Center: Navigation Links */}
          <nav className="hidden items-center justify-center gap-7 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm font-medium text-secondary-foreground transition-colors duration-150 hover:text-primary"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          {/* Right: Log in + Get started */}
          <div className="flex items-center justify-end gap-2.5 md:flex-1">
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-control border border-border-blue bg-white py-1 pl-1.5 pr-3 text-sm font-medium text-foreground transition-colors hover:border-primary"
                  aria-expanded={dropdownOpen}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">
                    {initials}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {user.displayName || user.email.split('@')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-secondary-foreground" strokeWidth={1.75} />
                </button>

                <AnimatePresence>
                  {dropdownOpen && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: 4 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-56 rounded-card border border-border-blue bg-white p-1.5 shadow-panel"
                    >
                      <div className="border-b border-border px-3 py-2 text-xs">
                        <p className="truncate font-semibold text-foreground">
                          {user.displayName || 'Account'}
                        </p>
                        <p className="truncate text-secondary-foreground">{user.email}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        onClick={() => setDropdownOpen(false)}
                        className="mt-1 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-secondary-foreground transition-colors hover:bg-tint hover:text-primary"
                      >
                        <LayoutDashboard className="h-4 w-4 text-primary" strokeWidth={1.75} />
                        Dashboard
                      </Link>
                      <Link
                        href="/billing"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-secondary-foreground transition-colors hover:bg-tint hover:text-primary"
                      >
                        <CreditCard className="h-4 w-4 text-primary" strokeWidth={1.75} />
                        Billing
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-secondary-foreground transition-colors hover:bg-tint hover:text-primary"
                      >
                        <Settings className="h-4 w-4 text-primary" strokeWidth={1.75} />
                        Settings
                      </Link>
                      {user.role === 'admin' && (
                        <Link
                          href="/admin"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-tint"
                        >
                          <Shield className="h-4 w-4" strokeWidth={1.75} />
                          Admin Panel
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-md border-t border-border px-3 py-2 text-sm text-deep transition-colors hover:bg-tint"
                      >
                        <LogOut className="h-4 w-4" strokeWidth={1.75} />
                        Log out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Button asChild variant="ghost" size="sm" className="text-sm font-semibold text-foreground">
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild size="sm" className="text-sm">
                  <Link href="/signup">Get started</Link>
                </Button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-control border border-border-blue bg-white text-foreground transition-colors hover:bg-tint md:hidden"
              aria-label="Toggle mobile menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? (
                <X className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Menu className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden border-t border-border bg-white px-4 pb-5 pt-4 md:hidden"
            >
              <div className="flex flex-col gap-2">
                {NAV_LINKS.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-md px-2.5 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-tint hover:text-primary"
                  >
                    {l.label}
                  </Link>
                ))}
                {!user && (
                  <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-border pt-4">
                    <Button asChild variant="secondary" size="sm">
                      <Link href="/login" onClick={() => setMenuOpen(false)}>
                        Log in
                      </Link>
                    </Button>
                    <Button asChild size="sm">
                      <Link href="/signup" onClick={() => setMenuOpen(false)}>
                        Get started
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
