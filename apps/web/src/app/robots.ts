import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';

/** Keep signed-in areas, auth one-time links and the API out of search; point crawlers at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/dashboard', '/admin', '/api-keys', '/urls', '/sites', '/submit', '/billing', '/settings', '/chat', '/tickets', '/reset-password', '/verify-email'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
