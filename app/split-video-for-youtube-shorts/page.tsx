import type { Metadata } from 'next';
import SeoLandingPage from '@/components/seo/SeoLandingPage';

export const metadata: Metadata = {
  title: 'Split Video for YouTube Shorts (60-Second Clips)',
  description:
    'Batch-split long streams, tutorials, and podcasts into 60-second YouTube Shorts locally in your browser.',
};

export default function YouTubeShortsPage() {
  return (
    <SeoLandingPage
      badge="YouTube Shorts · 60s default"
      headline="Turn long videos into YouTube Shorts."
      subheadline="Split gaming streams, lectures, and long-form YouTube videos into 60-second Shorts locally with zero upload delay."
      defaultClipSeconds={60}
      bullets={[
        'Pre-set to 60s for YouTube Shorts',
        'Lossless Fast copy preserves crisp 1080p & 4K source streams',
        'Save directly to a Shorts upload folder or download as ZIP',
        'Your raw footage stays 100% on your machine',
      ]}
      faq={[
        {
          q: 'Can I split a 2 GB livesteam recording?',
          a: 'Yes! Pro supports 2 GB+ files using WORKERFS streaming mounts.',
        },
        {
          q: 'Does it add any watermark?',
          a: 'Never. Not even on the Free plan.',
        },
      ]}
    />
  );
}
