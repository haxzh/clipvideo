import Link from 'next/link';
import { cn } from '@/lib/utils';

export function CutlineLogo({
  size = 'md',
  inverted = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}) {
  const box =
    size === 'sm'
      ? 'h-8 w-8 rounded-[10px]'
      : size === 'lg'
      ? 'h-10 w-10 rounded-[12px]'
      : 'h-9 w-9 rounded-[10px]';
  const text = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-[20px]';

  return (
    <Link
      href="/"
      className={cn(
        'group inline-flex items-center gap-2.5 font-sans font-bold tracking-[-0.03em]',
        inverted ? 'text-white' : 'text-foreground'
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center bg-primary text-white shadow-soft-sm transition-colors duration-150 group-hover:bg-primary-hover',
          box
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <circle cx="6" cy="6" r="2.75" />
          <circle cx="6" cy="18" r="2.75" />
          <path d="M20 4 8.12 15.88" />
          <path d="M14.47 14.48 20 20" />
          <path d="M8.12 8.12 12 12" />
        </svg>
      </span>
      <span className={text}>cutline</span>
    </Link>
  );
}
