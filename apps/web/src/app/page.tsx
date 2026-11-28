'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useWishlist } from '@/lib/wishlist-context';
import { useToast } from '@/lib/toast-context';
import {
  Search,
  Calendar,
  Users,
  Star,
  MapPin,
  Sparkles,
  ShieldCheck,
  Clock,
  ArrowRight,
  TrendingUp,
  Compass,
  CheckCircle2,
  Heart
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function HomePage() {
  const router = useRouter();
  const { formatPrice } = useCurrency();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { toast } = useToast();

  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0,10));
  const [checkOut, setCheckOut] = useState(new Date(Date.now() + 10 * 86400000).toISOString().slice(0,10));
  const [guests, setGuests] = useState('2');
  const [featuredProperties, setFeaturedProperties] = useState<any[]>([]);
  const [destinations, setDestinations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [propsRes, dests] = await Promise.all([
          api.getProperties(),
          api.getDestinations()
        ]);
        if (propsRes?.data) {
          setFeaturedProperties(propsRes.data.slice(0, 4));
        }
        setDestinations(dests || []);
      } catch (e) {
        console.warn('Failed to load home page data:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (destination) q.set('destination', destination);
    if (checkIn) q.set('checkIn', checkIn);
    if (checkOut) q.set('checkOut', checkOut);
    if (guests) q.set('guests', guests);
    router.push(`/properties?${q.toString()}`);
  };

  const handleFavoriteClick = async (p: any, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    let added: boolean;
    try { added = await toggleWishlist({
      id: p.id,
      title: p.title,
      city: p.city,
      country: p.country,
      heroImage: p.hero_image,
      startingPrice: p.startingPrice || 350,
      starRating: p.star_rating,
      guestReviewScore: p.guest_review_score
    }); } catch (err: any) { toast(err.message || 'Wishlist update failed', 'error'); return; }
    toast(added ? `Saved ${p.title} to your Wishlist!` : `Removed from Wishlist`, 'info');
  };

  return (
    <div className="space-y-24 pb-20">
      
      {/* 1. Cinematic Hero Section */}
      <section className="relative min-h-[85vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Background Luxury Imagery */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=2000&q=90"
            alt="TripSphere Luxury Estate"
            className="w-full h-full object-cover object-center scale-105 animate-pulse duration-10000"
          />
          <div className="absolute inset-0 hero-overlay" />
        </div>

        {/* Hero Content */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="relative z-10 max-w-5xl mx-auto text-center space-y-8 pt-12 pb-16"
        >
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full glass-panel-dark text-emerald-300 text-xs font-semibold tracking-wider uppercase shadow-lg border border-emerald-500/20">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            <span>Curated Sanctuaries & Architectural Estates</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold text-ivory-50 tracking-tight leading-[1.1]">
            Where Unrivaled Luxury <br />
            <span className="italic font-normal text-emerald-300">Meets Absolute Precision</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-ivory-200/90 font-light leading-relaxed">
            Reserve verified clifftop villas, Kyoto cedar ryokans, and alpine chalets with guaranteed real-time availability, 15-minute inventory holds, and dynamic seasonal pricing.
          </p>

          {/* Luxury Search Engine Bar */}
          <div className="max-w-4xl mx-auto glass-panel rounded-3xl p-3 sm:p-4 shadow-2xl border border-white/40">
            <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              
              {/* Destination */}
              <div className="text-left px-4 py-2.5 rounded-2xl bg-white/70 hover:bg-white transition-colors border border-gray-100">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-forest-800">
                  Destination
                </label>
                <div className="flex items-center space-x-2 mt-1">
                  <MapPin className="w-4 h-4 text-forest-600 shrink-0" />
                  <input
                    type="text"
                    aria-label="Destination" list="destination-suggestions" value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Kyoto, Santorini, Bali..."
                    className="w-full bg-transparent text-sm font-semibold text-gray-900 focus:outline-none placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* Check-In */}
              <div className="text-left px-4 py-2.5 rounded-2xl bg-white/70 hover:bg-white transition-colors border border-gray-100">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-forest-800">
                  Check-In
                </label>
                <div className="flex items-center space-x-2 mt-1">
                  <Calendar className="w-4 h-4 text-forest-600 shrink-0" />
                  <input
                    type="date" min={new Date().toISOString().slice(0,10)}
                    aria-label="Check-in date" value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Check-Out */}
              <div className="text-left px-4 py-2.5 rounded-2xl bg-white/70 hover:bg-white transition-colors border border-gray-100">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-forest-800">
                  Check-Out
                </label>
                <div className="flex items-center space-x-2 mt-1">
                  <Calendar className="w-4 h-4 text-forest-600 shrink-0" />
                  <input
                    type="date" min={new Date().toISOString().slice(0,10)}
                    aria-label="Check-out date" value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Guests & Action */}
              <div className="flex items-center space-x-2">
                <div className="flex-1 text-left px-4 py-2.5 rounded-2xl bg-white/70 hover:bg-white transition-colors border border-gray-100">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-forest-800">
                    Guests
                  </label>
                  <div className="flex items-center space-x-2 mt-1">
                    <Users className="w-4 h-4 text-forest-600 shrink-0" />
                    <select
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none cursor-pointer"
                    >
                      <option value="1">1 Guest</option>
                      <option value="2">2 Guests</option>
                      <option value="3">3 Guests</option>
                      <option value="4">4+ Guests</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="h-full px-6 py-3 rounded-2xl bg-forest-900 hover:bg-forest-800 text-ivory-50 flex items-center justify-center font-semibold text-sm shadow-lg hover:shadow-xl transition-all cursor-pointer"
                >
                  <Search className="w-5 h-5 text-emerald-300" />
                </button>
              </div>

            <datalist id="destination-suggestions">{destinations.map(d => <option key={d.city} value={d.city}>{d.country}</option>)}</datalist></form>
          </div>

          {/* Quick Pillars */}
          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs font-medium text-ivory-200">
            <span className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>PostgreSQL Concurrency Locking</span>
            </span>
            <span className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>15-Minute Real-Time Holds</span>
            </span>
            <span className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>FastAPI Decimal Precision Pricing</span>
            </span>
          </div>

        </motion.div>
      </section>

      {/* 2. Bento Grid Curated Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-forest-600 mb-2">
              FastAPI Analytics & Discovery
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950">
              World-Renowned Sanctuaries
            </h2>
          </div>
          <Link
            href="/properties"
            className="inline-flex items-center space-x-2 text-sm font-semibold text-forest-800 hover:text-forest-600 transition-colors"
          >
            <span>Explore all destinations</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {destinations.slice(0, 4).map((d, idx) => (
            <motion.div
              key={d.city}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.3 }}
              className={idx === 0 ? 'md:col-span-2 md:row-span-1 h-80' : 'h-80'}
            >
              <Link
                href={`/properties?destination=${encodeURIComponent(d.city)}`}
                className="group relative block w-full h-full rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300"
              >
                <img
                  src={
                    d.city === 'Kyoto'
                      ? 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80'
                      : d.city === 'Santorini'
                      ? 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80'
                      : d.city === 'Amalfi Coast'
                      ? 'https://images.unsplash.com/photo-1533900298318-6b8da08a523e?auto=format&fit=crop&w=1000&q=80'
                      : 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80'
                  }
                  alt={d.city}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/40 to-transparent" />
                
                <div className="absolute top-4 right-4 px-3 py-1 rounded-full glass-panel-dark text-xs font-semibold text-emerald-300 flex items-center space-x-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Demand: {d.demand_index}%</span>
                </div>

                <div className="absolute bottom-6 left-6 right-6 text-white space-y-1.5">
                  <div className="text-xs font-medium text-emerald-300 tracking-wider uppercase">
                    {d.country}
                  </div>
                  <h3 className="font-serif text-2xl font-bold">
                    {d.city}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-ivory-200 pt-1">
                    <span>Avg Rate: <strong className="text-white">{formatPrice(Number(d.average_daily_rate))}/night</strong></span>
                    <span className="italic opacity-80">{d.best_season}</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. Featured Luxury Properties */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-forest-600 mb-2">
            Verified Architectural Gems
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950">
            Hand-Selected Properties
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProperties.map((p) => {
            const fav = isWishlisted(p.id);
            return (
              <motion.div
                key={p.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-ivory-300/80 flex flex-col group relative"
              >
                <div className="relative h-60 overflow-hidden">
                  <img
                    src={p.hero_image}
                    alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full glass-panel text-[11px] font-bold text-forest-900 uppercase tracking-wide">
                    {p.category.replace('_', ' ')}
                  </div>
                  
                  {/* Heart button */}
                  <button
                    onClick={(e) => handleFavoriteClick(p, e)}
                    className={`absolute top-3 right-14 p-2 rounded-full glass-panel transition-transform hover:scale-110 ${
                      fav ? 'text-terracotta-600' : 'text-gray-600 hover:text-terracotta-600'
                    }`}
                    title="Bookmark"
                  >
                    <Heart className={`w-4 h-4 ${fav ? 'fill-terracotta-600' : ''}`} />
                  </button>

                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full glass-panel-dark text-[11px] font-bold text-emerald-400 flex items-center space-x-1">
                    <Star className="w-3.5 h-3.5 fill-emerald-400" />
                    <span>{p.guest_review_score}</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center text-xs text-forest-700 font-medium mb-1">
                      <MapPin className="w-3.5 h-3.5 mr-1 text-forest-600" />
                      <span>{p.city}, {p.country}</span>
                    </div>
                    <h3 className="font-serif text-lg font-bold text-forest-950 group-hover:text-forest-700 transition-colors line-clamp-1">
                      {p.title}
                    </h3>
                    <p className="text-xs text-charcoal-800/70 line-clamp-2 mt-1 leading-relaxed">
                      {p.headline}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-gray-500 uppercase tracking-wider block">From</span>
                      <span className="font-serif text-lg font-bold text-forest-950">
                        {formatPrice(p.startingPrice || 350)}
                        <span className="text-xs font-normal text-gray-500"> / night</span>
                      </span>
                    </div>

                    <Link
                      href={`/properties/${p.id}`}
                      className="px-4 py-2 rounded-xl bg-forest-900 hover:bg-forest-800 text-ivory-100 text-xs font-semibold transition-colors"
                    >
                      View Rooms
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 4. Enterprise Architecture & Reliability Section */}
      <section className="bg-forest-900 text-ivory-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Technical Excellence & Integrity
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold">
              Built for Flawless Travel Operations
            </h2>
            <p className="text-sm text-ivory-300 font-light leading-relaxed">
              TripSphere is engineered to solve hospitality’s toughest technical challenges: distributed inventory locking, date boundary concurrency, and sub-millisecond dynamic rate quotes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-3xl bg-forest-950/60 border border-forest-800 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-forest-800 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold">PostgreSQL Concurrency Engine</h3>
              <p className="text-xs text-ivory-300 leading-relaxed">
                Utilizes transactional row locks (<code className="text-emerald-300">SELECT ... FOR UPDATE</code>) and strict range constraints to prevent simultaneous double-booking across date spans.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-forest-950/60 border border-forest-800 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-forest-800 flex items-center justify-center text-amber-300">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold">15-Minute Atomic Holds</h3>
              <p className="text-xs text-ivory-300 leading-relaxed">
                Rooms are ephemerally locked during checkout with live countdown timers. Expired holds are automatically purged by asynchronous workers, instantly returning inventory.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-forest-950/60 border border-forest-800 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-forest-800 flex items-center justify-center text-emerald-400">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold">FastAPI Pricing Microservice</h3>
              <p className="text-xs text-ivory-300 leading-relaxed">
                Dedicated Python service calculating seasonal curves, occupancy multipliers, promo codes, and refund schedules using Python <code className="text-emerald-300">Decimal</code> currency precision.
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
