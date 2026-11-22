/** Public origin of the marketing site (the API is served from the same origin in production). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'https://foxindex.net').replace(/\/+$/, '');
