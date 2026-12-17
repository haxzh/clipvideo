import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const routes = [
    '',
    '/features',
    '/how-it-works',
    '/use-cases',
    '/pricing',
    '/faq',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/refund',
    '/split-video-for-whatsapp-status',
    '/video-splitter-for-instagram-reels',
    '/split-video-into-30-second-clips',
    '/split-video-for-youtube-shorts',
  ];

  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/pricing' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : route === '/pricing' ? 0.9 : 0.7,
  }));
}
