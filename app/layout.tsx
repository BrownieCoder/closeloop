import type { Metadata, Viewport } from 'next';

import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

const preferenceInitializationScript = `(function(){try{var root=document.documentElement;var mode=localStorage.getItem('closeloop-theme');if(mode!=='light'&&mode!=='dark'&&mode!=='system')mode='system';var resolved=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;root.classList.add(resolved);root.dataset.themeMode=mode;}catch(error){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: 'CloseLoop',
  title: {
    default: 'CloseLoop',
    template: '%s · CloseLoop',
  },
  description: 'Capture, decide, close, and let go.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CloseLoop',
  },
  formatDetection: {
    telephone: false,
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'CloseLoop',
    description: 'Capture, decide, close, and let go.',
    images: [{ url: '/og.png', width: 1729, height: 910, alt: 'CloseLoop' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CloseLoop',
    description: 'Capture, decide, close, and let go.',
    images: ['/og.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f7f3' },
    { media: '(prefers-color-scheme: dark)', color: '#111712' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: preferenceInitializationScript }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
