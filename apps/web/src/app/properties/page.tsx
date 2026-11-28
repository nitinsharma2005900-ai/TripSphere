'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useWishlist } from '@/lib/wishlist-context';
import { useToast } from '@/lib/toast-context';
import {
  Search,
  Filter,
  Star,
  MapPin,
  SlidersHorizontal,
  ChevronDown,
  Check,
  Building,
  DollarSign,
  Heart
} from 'lucide-react';
import { motion } from 'framer-motion';

function PropertiesContent() {
  const searchParams = useSearchParams();
  const destQuery = searchParams.get('destination') || '';
  const { formatPrice } = useCurrency();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { toast } = useToast();

  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);

  // Filter states
  const [destination, setDestination] = useState(destQuery);
  const [category, setCategory] = useState<string>(searchParams.get('category') || '');
  const [minRating, setMinRating] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [sortBy, setSortBy] = useState<string>('recommended');

  useEffect(() => {
    const timer = setTimeout(fetchProperties,200); return () => clearTimeout(timer);
  }, [category, minRating, maxPrice, sortBy, destination, searchParams.toString()]);
  useEffect(() => { setDestination(destQuery); }, [destQuery]);

  const fetchProperties = async () => {
    const current = ++requestSequence.current;
    setLoading(true); setError(null);
    try {
      const res = await api.getProperties({
        destination: destination || undefined,
        category: category || undefined,
        minRating: minRating > 0 ? minRating : undefined,
        maxPrice: maxPrice < 1500 ? maxPrice : undefined,
        sort: sortBy,
        checkInDate: searchParams.get('checkIn') || undefined,
        checkOutDate: searchParams.get('checkOut') || undefined,
        guestsCount: Number(searchParams.get('guests') || 2)
      });
      if (res?.data && current === requestSequence.current) {
        setProperties(res.data);
      }
    } catch (e: any) {
      if (current === requestSequence.current) setError(e.message || 'Search unavailable. Please retry.');
    } finally {
      if (current === requestSequence.current) setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProperties();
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
    toast(added ? `Saved ${p.title} to Wishlist!` : `Removed from Wishlist`, 'info');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Search Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950">
            Sanctuaries & Private Estates
          </h1>
          <p className="text-sm text-charcoal-800/70 mt-1">
            Browse our hand-verified collection of boutique hospitality retreats.
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2">
          <div className="relative w-72">
            <MapPin className="w-4 h-4 text-forest-600 absolute left-3 top-3" />
            <input
              type="text"
              aria-label="Destination" value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Search destination, city..."
              className="w-full pl-9 pr-4 py-2 rounded-full border border-ivory-400 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-forest-900 text-ivory-100 text-xs font-semibold hover:bg-forest-800 transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      {error && <p className="text-sm text-rose-800" role="alert">{error} <button className="underline" onClick={fetchProperties}>Retry search</button></p>}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Left Column: Filter Sidebar */}
        <aside className="lg:col-span-1 space-y-6 bg-white p-6 rounded-3xl border border-ivory-300 h-fit shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <span className="text-xs font-bold uppercase tracking-wider text-forest-900 flex items-center space-x-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
            </span>
            <button
              onClick={() => {
                setCategory('');
                setMinRating(0);
                setMaxPrice(1500);
                setSortBy('recommended');
                setDestination('');
              }}
              className="text-xs text-forest-600 hover:underline"
            >
              Reset
            </button>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">Category</label>
            {[
              { id: '', label: 'All Sanctuaries' },
              { id: 'HERITAGE_PALACE', label: 'Heritage Ryokans & Palaces' },
              { id: 'LUXURY_RESORT', label: 'Cliffside Luxury Resorts' },
              { id: 'ECO_LODGE', label: 'Rainforest Eco Lodges' },
              { id: 'CHALET', label: 'Alpine Chalets' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors ${
                  category === cat.id ? 'bg-forest-50 font-bold text-forest-900' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span>{cat.label}</span>
                {category === cat.id && <Check className="w-3.5 h-3.5 text-forest-700" />}
              </button>
            ))}
          </div>

          {/* Minimum Guest Rating */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">Guest Score</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 9.0, 9.5].map((score) => (
                <button
                  key={score}
                  onClick={() => setMinRating(score)}
                  className={`py-1.5 rounded-xl text-xs font-semibold border text-center transition-colors ${
                    minRating === score
                      ? 'bg-forest-900 text-white border-forest-900'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {score === 0 ? 'Any' : `${score}+`}
                </button>
              ))}
            </div>
          </div>

          {/* Max Price Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <label className="font-bold text-gray-700">Nightly Budget</label>
              <span className="font-semibold text-forest-900">Up to {formatPrice(maxPrice)}</span>
            </div>
            <input
              type="range"
              min="200"
              max="1500"
              step="50"
              aria-label="Nightly budget" value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-forest-700 cursor-pointer"
            />
          </div>

          {/* Sort By */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <label className="text-xs font-bold text-gray-700 block">Sort By</label>
            <select
              aria-label="Sort by" value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full text-xs font-semibold py-2 px-3 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-forest-600"
            >
              <option value="recommended">TripSphere Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Guest Score</option>
            </select>
          </div>

        </aside>

        {/* Right Column: Properties Listing */}
        <main className="lg:col-span-3 space-y-6">
          <div className="flex items-center justify-between text-xs text-charcoal-800/80">
            <span>Showing <strong className="text-forest-900">{properties.length}</strong> available sanctuaries</span>
            {destination && <span>Filtering by <strong>"{destination}"</strong></span>}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="bg-white rounded-3xl h-96 border border-gray-200" />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-ivory-300">
              <Building className="w-12 h-12 text-gray-300 mx-auto" />
              <h3 className="font-serif text-xl font-bold text-forest-950">No Sanctuaries Found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                No properties match your current filter parameters. Try broadening your budget or clearing the destination filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {properties.map((p) => {
                const fav = isWishlisted(p.id);
                return (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-ivory-300 flex flex-col group relative"
                  >
                    <div className="relative h-64 overflow-hidden">
                      <img
                        src={p.hero_image}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 px-3 py-1 rounded-full glass-panel text-[11px] font-bold text-forest-900 uppercase tracking-wide">
                        {p.category.replace('_', ' ')}
                      </div>
                      
                      {/* Heart Wishlist Button */}
                      <button
                        onClick={(e) => handleFavoriteClick(p, e)}
                        className={`absolute top-3 right-14 p-2 rounded-full glass-panel transition-transform hover:scale-110 ${
                          fav ? 'text-terracotta-600' : 'text-gray-600 hover:text-terracotta-600'
                        }`}
                        title="Save to Wishlist"
                      >
                        <Heart className={`w-4 h-4 ${fav ? 'fill-terracotta-600' : ''}`} />
                      </button>

                      <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full glass-panel-dark text-[11px] font-bold text-emerald-400 flex items-center space-x-1">
                        <Star className="w-3.5 h-3.5 fill-emerald-400" />
                        <span>{p.guest_review_score}</span>
                      </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center text-xs text-forest-700 font-medium mb-1">
                          <MapPin className="w-3.5 h-3.5 mr-1 text-forest-600" />
                          <span>{p.city}, {p.country}</span>
                        </div>
                        <h3 className="font-serif text-xl font-bold text-forest-950 group-hover:text-forest-700 transition-colors">
                          {p.title}
                        </h3>
                        <p className="text-xs text-charcoal-800/70 mt-1 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {p.amenities?.slice(0, 3).map((a: string) => (
                            <span key={a} className="text-[10px] bg-forest-50 text-forest-800 px-2 py-0.5 rounded-full font-medium">
                              {a}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-gray-500 uppercase tracking-wider block">Starting from</span>
                          <span className="font-serif text-xl font-bold text-forest-950">
                            {formatPrice(p.startingPrice || 350)}
                            <span className="text-xs font-normal text-gray-500"> / night</span>
                          </span>
                        </div>

                        <Link
                          href={`/properties/${p.id}?${searchParams.toString()}`}
                          className="px-5 py-2.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-ivory-100 text-xs font-semibold shadow-md transition-all"
                        >
                          Select Suites
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

        </main>
      </div>

    </div>
  );
}

export default function PropertiesPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading sanctuaries...</div>}>
      <PropertiesContent />
    </Suspense>
  );
}
