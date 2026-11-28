import { QueryProvider } from '@/components/QueryProvider';
import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { CurrencyProvider } from '@/lib/currency-context';
import { WishlistProvider } from '@/lib/wishlist-context';
import { ToastProvider } from '@/lib/toast-context';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'TripSphere – Luxury Travel Search, Hotel Inventory & Reservation Platform',
  description: 'Curated luxury hospitality booking engine featuring real-time inventory holds, dynamic pricing, and role-based management.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Plus+Jakarta+Sans:ital,wght@0,300..800;1,300..800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased bg-[#faf8f4] text-[#151918]">
        <QueryProvider><AuthProvider>
          <CurrencyProvider>
            <WishlistProvider>
              <ToastProvider>
                <Navbar />
                <main className="flex-1">
                  {children}
                </main>
                <Footer />
              </ToastProvider>
            </WishlistProvider>
          </CurrencyProvider>
        </AuthProvider></QueryProvider>
      </body>
    </html>
  );
}
