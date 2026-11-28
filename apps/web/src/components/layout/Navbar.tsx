'use client';
import { NotificationCenter } from './NotificationCenter';

import { useDialog } from '@/lib/use-dialog';
import { useCallback } from 'react';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useCurrency, CurrencyCode } from '@/lib/currency-context';
import { useWishlist } from '@/lib/wishlist-context';
import { UserRole } from '@tripsphere/shared-types';
import {
  Compass,
  Calendar,
  Shield,
  Briefcase,
  Headphones,
  ChevronDown,
  LogOut,
  Sparkles,
  MapPin,
  Menu,
  X,
  Heart,
  Globe,
  Trash2,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function Navbar() {
  const { user, logout } = useAuth();
  const { currency, setCurrency, formatPrice } = useCurrency();
  const { wishlist, toggleWishlist, count: wishlistCount } = useWishlist();

  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pathname = usePathname();

  const getDashboardHref = (role: UserRole) => {
    switch (role) {
      case 'TRAVELER': return '/dashboard/traveler';
      case 'PROPERTY_MANAGER': return '/dashboard/manager';
      case 'BOOKING_SUPPORT_AGENT': return '/dashboard/support';
      case 'PLATFORM_ADMINISTRATOR': return '/dashboard/admin';
      default: return '/dashboard/traveler';
    }
  };

  const roleLabels: Record<UserRole, { title: string; color: string; icon: any }> = {
    TRAVELER: { title: 'Traveler', color: 'bg-emerald-100 text-emerald-800 border-emerald-300', icon: Compass },
    PROPERTY_MANAGER: { title: 'Property Manager', color: 'bg-amber-100 text-amber-800 border-amber-300', icon: Briefcase },
    BOOKING_SUPPORT_AGENT: { title: 'Support Agent', color: 'bg-indigo-100 text-indigo-800 border-indigo-300', icon: Headphones },
    PLATFORM_ADMINISTRATOR: { title: 'Platform Admin', color: 'bg-rose-100 text-rose-800 border-rose-300', icon: Shield }
  };

  const currencies: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY'];

  useDialog(wishlistOpen, useCallback(() => setWishlistOpen(false), []));

  return (
    <>
      <header className="sticky top-0 z-40 glass-panel border-b border-ivory-300/80 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            
            {/* Logo & Brand */}
            <Link href="/" className="flex items-center space-x-3 group">
              <div className="w-10 h-10 rounded-xl bg-forest-900 flex items-center justify-center text-ivory-100 shadow-md group-hover:scale-105 transition-transform">
                <Compass className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <span className="font-serif text-2xl font-bold tracking-tight text-forest-950 block leading-tight">
                  TripSphere
                </span>
                <span className="text-[10px] tracking-widest uppercase text-forest-600 font-semibold block">
                  Luxury Hospitality
                </span>
              </div>
            </Link>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center space-x-8">
              <Link
                href="/"
                className={`text-sm font-medium transition-colors hover:text-forest-700 ${
                  pathname === '/' ? 'text-forest-900 font-semibold' : 'text-charcoal-800/80'
                }`}
              >
                Discover
              </Link>
              <Link
                href="/properties"
                className={`text-sm font-medium transition-colors hover:text-forest-700 ${
                  pathname.startsWith('/properties') ? 'text-forest-900 font-semibold' : 'text-charcoal-800/80'
                }`}
              >
                Sanctuaries & Villas
              </Link>
              {user && (
                <Link
                  href={getDashboardHref(user.role)}
                  className={`text-sm font-medium transition-colors hover:text-forest-700 ${
                    pathname.startsWith('/dashboard') ? 'text-forest-900 font-semibold' : 'text-charcoal-800/80'
                  }`}
                >
                  Dashboard
                </Link>
              )}
            </nav>

            {/* Controls: Currency, Wishlist, Role Switcher & User Profile */}
            <div className="hidden lg:flex items-center space-x-3">
              
              {/* Currency Selector */}
              <div className="relative">
                <button
                  onClick={() => setCurrencyMenuOpen(!currencyMenuOpen)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-charcoal-800 bg-white border border-ivory-300 hover:border-forest-600 transition-colors shadow-sm"
                  title="Switch Currency"
                >
                  <Globe className="w-3.5 h-3.5 text-forest-700" />
                  <span>{currency}</span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>

                {currencyMenuOpen && (
                  <div className="absolute right-0 mt-2 w-28 bg-white rounded-2xl shadow-xl border border-ivory-300 py-1.5 z-50 animate-in fade-in slide-in-from-top-2">
                    {currencies.map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          setCurrency(c);
                          setCurrencyMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                          currency === c ? 'font-bold text-forest-900 bg-forest-50' : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span>{c}</span>
                        {currency === c && <span className="w-1.5 h-1.5 rounded-full bg-forest-800" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Wishlist Button */}
              <button
                aria-label="View Saved Sanctuaries" onClick={() => setWishlistOpen(true)}
                className="relative p-2 rounded-full bg-white border border-ivory-300 hover:border-terracotta-400 text-charcoal-800 transition-colors shadow-sm"
                title="View Saved Sanctuaries"
              >
                <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'text-terracotta-600 fill-terracotta-600' : 'text-gray-500'}`} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-terracotta-600 text-white text-[10px] font-bold flex items-center justify-center animate-bounce">
                    {wishlistCount}
                  </span>
                )}
              </button>

              {user ? (
                <div className="flex items-center space-x-2.5 pl-2 border-l border-ivory-300">
                  <Link href={getDashboardHref(user.role)} className="flex items-center space-x-2 group">
                    <img
                      src={user.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                      alt={user.fullName}
                      className="w-8 h-8 rounded-full object-cover border-2 border-forest-600/30 group-hover:border-forest-600 transition-colors"
                    />
                    <div className="text-left hidden xl:block">
                      <span className="text-xs font-semibold text-forest-950 block leading-tight">
                        {user.fullName}
                      </span>
                    </div>
                  </Link>
                  <button
                    onClick={logout}
                    className="p-1.5 text-gray-400 hover:text-terracotta-600 transition-colors"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="px-5 py-2.5 rounded-full bg-forest-900 hover:bg-forest-800 text-ivory-100 text-xs font-semibold tracking-wide transition-all shadow-md hover:shadow-lg"
                >
                  Sign In
                </Link>
              )}
            </div>

            <NotificationCenter />
            {/* Mobile hamburger button */}
            <div className="flex lg:hidden items-center space-x-2">
              <button
                aria-label="View Saved Sanctuaries" onClick={() => setWishlistOpen(true)}
                className="p-2 rounded-lg text-forest-900"
              >
                <Heart className={`w-5 h-5 ${wishlistCount > 0 ? 'text-terracotta-600 fill-terracotta-600' : ''}`} />
              </button>
              <button
                aria-label="Open navigation menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-forest-900 hover:bg-forest-100"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>

          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-ivory-300 bg-white px-4 pt-3 pb-6 space-y-4">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-forest-950 py-2 border-b border-gray-50"
            >
              Discover
            </Link>
            <Link
              href="/properties"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-forest-950 py-2 border-b border-gray-50"
            >
              Sanctuaries & Villas
            </Link>
            {user && (
              <Link
                href={getDashboardHref(user.role)}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-medium text-forest-950 py-2 border-b border-gray-50"
              >
                Dashboard ({roleLabels[user.role].title})
              </Link>
            )}

            {/* Mobile Currency */}
            <div className="flex items-center justify-between py-2 border-b border-gray-50 text-xs">
              <span className="font-semibold text-gray-600">Currency</span>
              <div className="flex space-x-1">
                {currencies.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCurrency(c)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold ${currency === c ? 'bg-forest-900 text-white' : 'bg-gray-100 text-gray-700'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {!user && <Link href="/login" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>}
            {user && <button onClick={logout}>Sign Out</button>}
          </div>
        )}
      </header>

      {/* Wishlist Drawer Sliding Modal */}
      <AnimatePresence>
        {wishlistOpen && (
          <div role="dialog" aria-modal="true" aria-label="Saved sanctuaries" className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setWishlistOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-ivory-300 flex flex-col z-10"
            >
              {/* Drawer Header */}
              <div className="p-6 border-b border-ivory-300 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Heart className="w-5 h-5 text-terracotta-600 fill-terracotta-600" />
                  <h3 className="font-serif text-xl font-bold text-forest-950">
                    Saved Sanctuaries ({wishlistCount})
                  </h3>
                </div>
                <button
                  onClick={() => setWishlistOpen(false)}
                  className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {wishlist.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
                    <Heart className="w-12 h-12 text-gray-300 stroke-1" />
                    <p className="font-serif text-lg font-bold text-forest-950">Your Wishlist is Empty</p>
                    <p className="text-xs text-gray-500 max-w-xs">
                      Click the heart icon on any retreat or villa card to bookmark it for later exploration.
                    </p>
                  </div>
                ) : (
                  wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl border border-ivory-300 bg-ivory-50/50 flex space-x-4 items-center"
                    >
                      <img
                        src={item.heroImage}
                        alt={item.title}
                        className="w-20 h-20 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-serif text-sm font-bold text-forest-950 truncate">
                          {item.title}
                        </h4>
                        <p className="text-xs text-gray-500">
                          {item.city}, {item.country}
                        </p>
                        <p className="text-xs font-bold text-forest-900 mt-1">
                          {formatPrice(item.startingPrice)} <span className="text-[10px] font-normal text-gray-400">/ night</span>
                        </p>
                      </div>
                      <div className="flex flex-col space-y-2">
                        <Link
                          href={`/properties/${item.id}`}
                          onClick={() => setWishlistOpen(false)}
                          className="p-2 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs flex items-center justify-center"
                          title="View Suite"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => toggleWishlist(item).catch(() => window.alert('Wishlist update failed. Please retry.'))}
                          className="p-2 rounded-xl bg-white border border-gray-200 text-gray-400 hover:text-rose-600 text-xs"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Drawer Footer */}
              {wishlist.length > 0 && (
                <div className="p-6 border-t border-ivory-300 bg-gray-50">
                  <Link
                    href="/properties"
                    onClick={() => setWishlistOpen(false)}
                    className="w-full py-3 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white font-bold text-xs flex items-center justify-center space-x-2"
                  >
                    <span>Continue Exploring Sanctuaries</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
