import type { Metadata, Viewport } from "next";
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AppProviders } from '@/components/providers';

/**
 * Root Layout (Server Component)
 * Pure Server Component for optimal SEO and performance.
 * Metadata and Viewport are exported statically.
 */

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter', 
  display: 'swap', 
});

export const metadata: Metadata = {
  title: "TableServe - QR Menu & Ordering System",
  description: "A modern, full-stack web application designed to help restaurants streamline their ordering process via QR codes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className={`${inter.className} antialiased bg-background`}>
        <AppProviders>
          {children}
          <Toaster />
        </AppProviders>
      </body>
    </html>
  );
}
