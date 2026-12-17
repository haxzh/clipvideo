import type { Metadata } from 'next';
import SeoLandingPage from '@/components/seo/SeoLandingPage';

export const metadata: Metadata = {
  title: 'Video Splitter for Instagram Reels (60s & 90s Clips)',
  description:
    'Turn long podcasts, interviews, and vlogs into Instagram Reels clips in seconds inside your browser. Zero server uploads.',
};

export default function InstagramReelsPage() {
  return (
    <SeoLandingPage
      badge="Instagram Reels · 60s default"
      headline="Video splitter built for Instagram Reels."
      subheadline="Cut 1-hour podcasts, webinars, and creator vlogs into crisp 60-second or 90-second Reels without waiting for cloud uploads."
      defaultClipSeconds={60}
      bullets={[
        'Pre-configured for 60s Reels (or switch to 30s / 90s custom)',
        'Streams clips straight into a desktop folder on Chrome & Edge',
        'Handles 2 GB+ 4K recordings on Pro with flat memory usage',
        'Zero watermarks and zero cloud privacy risk',
      ]}
      faq={[
        {
          q: 'What if I need exact frame boundaries?',
          a: 'Switch from Fast copy to Accurate cut on Pro to re-encode frame-exact timestamps.',
        },
        {
          q: 'Are my unreleased Reels private?',
          a: 'Yes—your video never leaves your device.',
        },
      ]}
    />
  );
}
