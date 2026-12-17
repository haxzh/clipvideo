import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ToastProvider } from '@/components/ui/toast';
import { PwaRegister } from '@/components/providers/PwaRegister';
import { getSiteUrl } from '@/lib/site-url';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Cutline — Long video. Clean cuts. Private browser video splitter',
    template: '%s | Cutline',
  },
  description:
    'Split long videos into Reels, Shorts, WhatsApp Status & Telegram clips in seconds right in your browser. Your video never leaves your device.',
  keywords: [
    'video splitter',
    'split video online',
    'private video splitter',
    'whatsapp status video splitter',
    'instagram reels splitter',
    'browser video clipper',
    'ffmpeg wasm',
  ],
  openGraph: {
    title: 'Cutline — Long video. Clean cuts.',
    description:
      'Turn one long video into many short clips right in your browser. Zero uploads, instant Fast copy, works offline.',
    type: 'website',
    siteName: 'Cutline',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cutline — Long video. Clean cuts.',
    description: 'Split videos locally in your browser. Your video never leaves your device.',
  },
};

export const viewport: Viewport = {
  themeColor: '#2563EB',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background text-foreground">
        <ThemeProvider>
          <ToastProvider>
            <PwaRegister />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
