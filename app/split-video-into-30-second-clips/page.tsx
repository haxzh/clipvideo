import type { Metadata } from 'next';
import SeoLandingPage from '@/components/seo/SeoLandingPage';

export const metadata: Metadata = {
  title: 'Split Video Into 30 Second Clips Online (No Upload)',
  description:
    'Split any MP4, MOV, or MKV video into equal 30-second clips locally in your browser. Fast, private, and free to start.',
};

export default function ThirtySecondClipsPage() {
  return (
    <SeoLandingPage
      badge="30-Second Auto Splitter"
      headline="Split any video into 30-second clips."
      subheadline="Drop your video once and get clean, sequential 30-second MP4 clips in seconds—processed 100% locally in your browser."
      defaultClipSeconds={30}
      bullets={[
        'Automatic 30s segment calculation with clean remainder handling',
        'Multi-worker parallel processing for fast multi-clip exports',
        'Direct folder saving or one-click ZIP download',
        'Works offline after first load as an installable PWA',
      ]}
      faq={[
        {
          q: 'What happens to the last clip if the video is not a multiple of 30s?',
          a: 'The final clip automatically keeps the exact remaining duration.',
        },
        {
          q: 'Do I need to install software?',
          a: 'No—everything runs inside your browser via WebAssembly.',
        },
      ]}
    />
  );
}
