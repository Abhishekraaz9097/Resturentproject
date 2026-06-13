/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production';

/**
 * @fileOverview Next.js Configuration with Optimized CSP for Firebase Studio.
 * Explicitly added firebasestorage.googleapis.com to connect-src to fix storage upload/delete failures.
 */

const devCsp = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline' *.googleapis.com *.firebaseapp.com *.firebaseio.com;
  connect-src 'self' ws: wss: *.googleapis.com wss://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://storage.googleapis.com https://firebasestorage.googleapis.com https://*.firebasestorage.app https://*.cloudfunctions.net https://*.cloudworkstations.dev;
  frame-ancestors 'self' https://*.cloudworkstations.dev https://firebase.google.com;
  frame-src 'self' https://*.firebaseapp.com https://*.cloudworkstations.dev;
  img-src 'self' data: blob: *.googleusercontent.com https://placehold.co https://firebasestorage.googleapis.com https://*.firebasestorage.app https://*.googleapis.com https://picsum.photos;
  style-src 'self' 'unsafe-inline' *.googleapis.com https://fonts.googleapis.com;
  font-src 'self' data: *.gstatic.com https://fonts.gstatic.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

const prodCsp = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://*.firebaseapp.com https://*.firebaseio.com;
  style-src 'self' 'unsafe-inline' 'unsafe-hashes' https://fonts.googleapis.com;
  img-src 'self' data: https://firebasestorage.googleapis.com https://*.firebasestorage.app *.googleusercontent.com https://picsum.photos;
  connect-src 'self' wss://*.firebaseio.com https://*.googleapis.com https://firebase.googleapis.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://storage.googleapis.com https://firebasestorage.googleapis.com https://*.firebasestorage.app https://*.cloudfunctions.net;
  font-src 'self' data: *.gstatic.com https://fonts.gstatic.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
`.replace(/\s{2,}/g, ' ').trim();

const nextConfig = {
  output: "standalone", 
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "placehold.co" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "*.firebasestorage.app" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "*.googleapis.com" },
      { protocol: "https", hostname: "picsum.photos" }
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: isDev ? devCsp : prodCsp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Frame-Options', value: isDev ? 'SAMEORIGIN' : 'DENY' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
