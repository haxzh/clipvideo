import type { Metadata } from 'next';
import SeoLandingPage from '@/components/seo/SeoLandingPage';

export const metadata: Metadata = {
  title: 'Split Video for WhatsApp Status (30-Second Parts)',
  description:
    'Automatically split long videos into 30-second WhatsApp Status clips right in your browser. Private, instant, zero uploads.',
};

export default function WhatsAppStatusPage() {
  return (
    <SeoLandingPage
      badge="WhatsApp Status · 30s default"
      headline="Split any video for WhatsApp Status in seconds."
      subheadline="WhatsApp Status caps video at 30 seconds. Cutline slices your video into clean, numbered 30s parts locally—without uploading anything."
      defaultClipSeconds={30}
      bullets={[
        'Pre-set to 30 seconds for instant WhatsApp Status uploads',
        'Fast copy mode preserves original video & audio quality',
        'Numbered filenames (clip_001, clip_002) keep your story in order',
        'Works on Android Chrome, desktop Chrome, Edge, and Safari',
      ]}
      faq={[
        {
          q: 'Does WhatsApp reduce quality after splitting?',
          a: 'Cutline uses lossless stream copy by default so we never add extra compression before you post.',
        },
        {
          q: 'Can I split a 10-minute wedding or event video?',
          a: 'Yes! On Free or Pro, Cutline splits long recordings without uploading a single megabyte.',
        },
      ]}
    />
  );
}
