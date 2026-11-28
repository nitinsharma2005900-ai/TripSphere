'use client';
import { useAuth } from '@/lib/auth-context';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const roles: Record<string,string> = { traveler: 'TRAVELER', manager: 'PROPERTY_MANAGER', support: 'BOOKING_SUPPORT_AGENT', admin: 'PLATFORM_ADMINISTRATOR' };
  if (isLoading) return <p className="p-12 text-center">Checking your session...</p>;
  if (!user) return <div className="p-12 text-center"><p>Sign in to view your dashboard.</p><Link className="underline" href="/login">Sign In</Link></div>;
  if (roles[pathname.split('/')[2]] !== user.role) return <p className="p-12 text-center" role="alert">This dashboard is restricted to its assigned staff role.</p>;
  return children;
}
