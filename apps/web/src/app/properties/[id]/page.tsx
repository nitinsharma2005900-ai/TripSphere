'use client';

import { useDialog } from '@/lib/use-dialog';
import { useCallback } from 'react';
import React, { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useWishlist } from '@/lib/wishlist-context';
import { useToast } from '@/lib/toast-context';
import {
  Star,
  MapPin,
  Calendar,
  Users,
  ShieldCheck,
  Sparkles,
  Check,
  Maximize2,
  Bed,
  Layers,
  ArrowRight,
  Clock,
  Heart,
  Share2,
  X,
  AlertCircle,
  Tag,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function PropertyDetailPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [quote, setQuote] = useState<any>(null);
  const [availability, setAvailability] = useState<any[]>([]);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const { formatPrice } = useCurrency();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { toast } = useToast();

  const [property, setProperty] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Booking selections
  const [checkInDate, setCheckInDate] = useState(searchParams.get('checkIn') || new Date(Date.now() + 7 * 86400000).toISOString().slice(0,10));
  const [checkOutDate, setCheckOutDate] = useState(searchParams.get('checkOut') || new Date(Date.now() + 10 * 86400000).toISOString().slice(0,10));
  const [roomsCount, setRoomsCount] = useState(1);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [selectedRatePlanId, setSelectedRatePlanId] = useState<string>('');
  
  // Interactive Promo Code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoDiscountPct, setPromoDiscountPct] = useState<number>(0);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);

  const [isHolding, setIsHolding] = useState(false);
  const [holdError, setHoldError] = useState<string | null>(null);

  // Room Comparison Modal State
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);

  useEffect(() => {
    async function loadProperty() {
      try {
        const res = await api.getPropertyById(id);
        if (res?.data) {
          setProperty(res.data);
          if (res.data.rooms && res.data.rooms.length > 0) {
            setSelectedRoomId(res.data.rooms[0].id);
            if (res.data.rooms[0].ratePlans?.length > 0) {
              setSelectedRatePlanId(res.data.rooms[0].ratePlans[0].id);
            }
          }
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load property');
      } finally {
        setLoading(false);
      }
    }
    loadProperty();
  }, [id]);

  const selectedRoom = property?.rooms?.find((r: any) => r.id === selectedRoomId);
  useEffect(() => {
    if (!selectedRoom) return;
    if (!selectedRoom.ratePlans?.some((p:any) => p.id === selectedRatePlanId)) setSelectedRatePlanId(selectedRoom.ratePlans?.[0]?.id || '');
  }, [selectedRoomId, property]);
  const selectedPlan = selectedRoom?.ratePlans?.find((p: any) => p.id === selectedRatePlanId);

  useEffect(() => {
    if (!selectedRoomId) return;
    let alive = true;
    setQuote(null); setQuoteError(null);
    const timer = setTimeout(async () => {
      try {
        const [q, a] = await Promise.all([
          api.quote({ roomTypeId: selectedRoomId, checkInDate, checkOutDate, roomsCount, guestsCount: Number(searchParams.get('guests') || 2), ratePlanId: selectedRatePlanId || undefined, promoCode: appliedPromo || undefined }),
          api.getPropertyAvailability(property.id, checkInDate, checkOutDate)
        ]);
        if (alive) { setQuote(q.data); setAvailability(a.data.roomAvailability); }
      } catch (err: any) { if (alive) setQuoteError(err.message); }
    }, 250);
  return () => { alive = false; clearTimeout(timer); };
  }, [selectedRoomId, selectedRatePlanId, checkInDate, checkOutDate, roomsCount, appliedPromo, property?.id]);
  const nights = quote?.nightsCount || 0;
  const baseRate = quote?.baseRatePerNight || 0;
  const planDiscountPct = selectedPlan?.discount_percent || 0;
  const planDiscountAmount = quote?.ratePlanDiscount || 0;
  const promoDiscountAmount = quote?.promoDiscount || 0;
  const rawSubtotal = quote?.roomSubtotal || 0;
  const totalDiscount = quote?.discountAmount || 0;
  const estimatedTax = quote?.taxAmount || 0;
  const estimatedServiceFee = quote?.serviceFee || 0;
  const estimatedTotal = quote?.totalAmount || 0;
  const availableRooms = availability.find(a => a.roomId === selectedRoomId)?.availableRoomsCount || 0;

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (code === 'LUXURY15') {
      setAppliedPromo('LUXURY15');
      setPromoDiscountPct(15);
      setPromoMessage('Promo LUXURY15 applied! 15% discount granted.');
      toast('Promo LUXURY15 applied! (15% savings)', 'success');
    } else if (code === 'SUMMER20') {
      setAppliedPromo('SUMMER20');
      setPromoDiscountPct(20);
      setPromoMessage('Promo SUMMER20 applied! 20% discount granted.');
      toast('Promo SUMMER20 applied! (20% savings)', 'success');
    } else if (code === 'FIRSTESCAPE') {
      setAppliedPromo('FIRSTESCAPE');
      setPromoDiscountPct(10);
      setPromoMessage('FIRSTESCAPE applies a $50 credit per room.');
      toast('FIRSTESCAPE selected. The server quote includes the credit.', 'success');
    } else {
      setPromoMessage('Invalid promo code. Try LUXURY15 or SUMMER20.');
      toast('Invalid promo code entered.', 'error');
    }
  };

  const handleCreateHold = async () => {
    if (!user) { router.push('/login'); return; }
    if (!selectedRoomId || !quote) return;
    setIsHolding(true);
    setHoldError(null);

    try {
      const res = await api.createHold({
        roomTypeId: selectedRoomId,
        checkInDate,
        checkOutDate,
        roomsCount,
        guestsCount: Number(searchParams.get('guests') || 2),
        ratePlanId: selectedRatePlanId || undefined,
        promoCode: appliedPromo || undefined
      });

      if (res?.data?.holdId) {
        toast('15-Minute Inventory Hold locked successfully!', 'success');
        router.push(`/checkout?holdId=${res.data.holdId}`);
      }
    } catch (err: any) {
      setHoldError(err.message || 'Failed to create inventory hold. Rooms may be sold out for selected dates.');
      toast(err.message || 'Failed to lock hold', 'error');
    } finally {
      setIsHolding(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!property) return;
    let added: boolean;
    try { added = await toggleWishlist({
      id: property.id,
      title: property.title,
      city: property.city,
      country: property.country,
      heroImage: property.hero_image,
      startingPrice: property.rooms?.[0]?.base_price_per_night || 400,
      starRating: property.star_rating,
      guestReviewScore: property.guest_review_score
    }); } catch (err: any) { toast(err.message || 'Wishlist update failed', 'error'); return; }
    toast(added ? 'Saved to your Wishlist!' : 'Removed from Wishlist', 'info');
  };

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href).then(() => toast('Sanctuary URL copied to clipboard!', 'success')).catch(() => toast('Clipboard unavailable. Copy the address from your browser.', 'error'));
    }
  };

  useDialog(isComparisonOpen, useCallback(() => setIsComparisonOpen(false), []));
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-forest-800 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-forest-900">Loading sanctuary architecture...</p>
      </div>
    );
  }

  if (error || !property) {
    return <div className="max-w-7xl mx-auto px-4 py-20 text-center text-rose-700">Property not found.</div>;
  }

  const isFav = isWishlisted(property.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      
      {/* 1. Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-forest-700 uppercase tracking-widest mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-800">
              {property.category.replace('_', ' ')}
            </span>
            <span>•</span>
            <span className="flex items-center">
              <MapPin className="w-3.5 h-3.5 mr-1" />
              {property.city}, {property.country}
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-forest-950">
            {property.title}
          </h1>
          <p className="text-sm text-charcoal-800/80 mt-1 max-w-2xl">
            {property.headline}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Wishlist Button */}
          <button
            aria-label={isWishlisted(property.id) ? "Remove from wishlist" : "Save to wishlist"} onClick={handleToggleFavorite}
            className={`p-2.5 rounded-2xl border transition-all ${
              isFav ? 'bg-terracotta-50 border-terracotta-400 text-terracotta-600' : 'bg-white border-ivory-300 text-gray-500 hover:text-terracotta-600'
            }`}
            title="Bookmark Sanctuary"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-terracotta-600' : ''}`} />
          </button>

          {/* Share Button */}
          <button
            onClick={handleShare}
            className="p-2.5 rounded-2xl bg-white border border-ivory-300 text-gray-500 hover:text-forest-800 transition-colors"
            title="Share Link"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Compare Button */}
          <button
            onClick={() => setIsComparisonOpen(true)}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl border border-ivory-400 bg-white text-xs font-semibold text-forest-950 hover:bg-forest-50 transition-colors shadow-sm"
          >
            <Layers className="w-4 h-4 text-forest-700" />
            <span>Compare Suites</span>
          </button>

          <div className="px-3.5 py-2 rounded-2xl bg-forest-900 text-ivory-50 flex items-center space-x-1.5 text-xs font-bold shadow-md">
            <Star className="w-4 h-4 fill-emerald-400 text-emerald-400" />
            <span>{property.guest_review_score}</span>
            <span className="text-ivory-400 font-normal">({property.review_count} reviews)</span>
          </div>
        </div>
      </div>

      {/* 2. Photo Gallery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-[440px] rounded-3xl overflow-hidden shadow-lg border border-ivory-300">
        <div className="md:col-span-2 h-full">
          <img
            src={property.hero_image}
            alt={property.title}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
          />
        </div>
        <div className="md:col-span-1 flex flex-col gap-4 h-full">
          {property.images?.slice(0, 2).map((img: string, i: number) => (
            <div key={i} className="h-1/2 overflow-hidden">
              <img src={img} alt="suite" className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
            </div>
          ))}
        </div>
        <div className="md:col-span-1 flex flex-col gap-4 h-full">
          {property.images?.slice(2, 4).map((img: string, i: number) => (
            <div key={i} className="h-1/2 overflow-hidden">
              <img src={img} alt="suite" className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
            </div>
          ))}
        </div>
      </div>

      {/* 3. Main Details & Booking Hold Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        
        {/* Left 2 Cols: Description, Amenities & Room Types */}
        <div className="lg:col-span-2 space-y-10">
          
          {/* About */}
          <div className="bg-white p-8 rounded-3xl border border-ivory-300 space-y-4 shadow-sm">
            <h2 className="font-serif text-2xl font-bold text-forest-950">
              The Sanctuary Experience
            </h2>
            <p className="text-sm text-charcoal-800 leading-relaxed font-light">
              {property.description}
            </p>
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-forest-800 font-medium gap-2">
              <span>Check-in: <strong>{property.check_in_time}</strong></span>
              <span>Check-out: <strong>{property.check_out_time}</strong></span>
              <span>Free Cancellation: <strong>{property.cancellation_policy_hours} hours prior</strong></span>
            </div>
          </div>

          {/* Amenities Grid */}
          <div className="bg-white p-8 rounded-3xl border border-ivory-300 space-y-4 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-forest-950">
              Signature Amenities
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {property.amenities?.map((amenity: string) => (
                <div key={amenity} className="flex items-center space-x-2.5 text-xs text-charcoal-800 p-2.5 rounded-2xl bg-forest-50/60">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-medium">{amenity}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Room Selection */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-forest-950">
                Available Suites & Pavilions
              </h2>
              <span className="text-xs text-forest-700 font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Instant Availability Confirmed</span>
              </span>
            </div>

            <div className="space-y-4">
              {property.rooms?.map((room: any) => {
                const isSelected = selectedRoomId === room.id;
                return (
                  <motion.div
                    key={room.id}
                    layout
                    onClick={() => {
                      setSelectedRoomId(room.id);
                      if (room.ratePlans?.length > 0) {
                        setSelectedRatePlanId(room.ratePlans[0].id);
                      }
                    }}
                    className={`p-6 rounded-3xl border transition-all cursor-pointer flex flex-col md:flex-row gap-6 ${
                      isSelected
                        ? 'bg-white border-forest-800 ring-2 ring-forest-800/20 shadow-md'
                        : 'bg-white border-ivory-300 hover:border-forest-600'
                    }`}
                  >
                    <div className="md:w-56 h-40 rounded-2xl overflow-hidden shrink-0">
                      <img
                        src={room.images?.[0] || property.hero_image}
                        alt={room.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-lg font-bold text-forest-950">
                            {room.name}
                          </h3>
                          <span className="font-serif text-xl font-bold text-forest-900">
                            {formatPrice(room.base_price_per_night)}
                            <span className="text-xs font-normal text-gray-500"> / night</span>
                          </span>
                        </div>

                        <p className="text-xs text-charcoal-800/70 line-clamp-2 mt-1">
                          {room.description}
                        </p>

                        <div className="flex items-center space-x-4 text-xs text-gray-600 mt-3">
                          <span className="flex items-center space-x-1">
                            <Maximize2 className="w-3.5 h-3.5 text-forest-600" />
                            <span>{room.room_size_sqm} m²</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <Bed className="w-3.5 h-3.5 text-forest-600" />
                            <span>{room.bed_config}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <Users className="w-3.5 h-3.5 text-forest-600" />
                            <span>Up to {room.max_guests} guests</span>
                          </span>
                        </div>
                      </div>

                      {/* Rate Plan Picker for this room */}
                      {isSelected && room.ratePlans?.length > 0 && (
                        <div className="pt-3 border-t border-gray-100 space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-forest-800 block">
                            Select Rate Plan
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {room.ratePlans.map((rp: any) => (
                              <button
                                key={rp.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedRatePlanId(rp.id);
                                }}
                                className={`p-3 rounded-2xl text-left border text-xs transition-colors ${
                                  selectedRatePlanId === rp.id
                                    ? 'bg-forest-50 border-forest-700 font-bold text-forest-950'
                                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                <div className="flex justify-between items-center mb-1">
                                  <span>{rp.name}</span>
                                  {rp.discount_percent > 0 && (
                                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-bold">
                                      -{rp.discount_percent}%
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-gray-500 block">
                                  {rp.free_cancellation ? 'Free Cancellation' : 'Non-Refundable'} • {rp.breakfast_included ? 'Breakfast Included' : 'Room Only'}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Right Col: Sticky 15-Minute Hold & Booking Widget */}
        <div className="lg:col-span-1">
          <div className="sticky top-28 bg-white p-7 rounded-3xl border border-ivory-300 shadow-xl space-y-6">
            
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">Estimated Quote</span>
                <span className="font-serif text-3xl font-bold text-forest-950">
                  {formatPrice(estimatedTotal)}
                </span>
                <span className="text-xs text-gray-500 block">for {nights} night{nights > 1 ? 's' : ''} stay</span>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>15-min Hold</span>
              </div>
            </div>

            {/* Date Pickers */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <label className="text-[10px] uppercase font-bold text-gray-500 block">Check-In</label>
                <input
                  type="date" min={new Date().toISOString().slice(0,10)}
                  aria-label="Check-in date" value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-full bg-transparent text-xs font-semibold focus:outline-none mt-1"
                />
              </div>
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <label className="text-[10px] uppercase font-bold text-gray-500 block">Check-Out</label>
                <input
                  type="date" min={new Date().toISOString().slice(0,10)}
                  aria-label="Check-out date" value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className="w-full bg-transparent text-xs font-semibold focus:outline-none mt-1"
                />
              </div>
            </div>

            {/* Rooms Count */}
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex justify-between items-center">
              <span className="text-xs font-semibold text-gray-700">Rooms Required</span>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setRoomsCount(Math.max(1, roomsCount - 1))}
                  className="w-7 h-7 rounded-full bg-white border border-gray-300 flex items-center justify-center font-bold text-sm"
                >
                  -
                </button>
                <span className="text-xs font-bold text-forest-950">{roomsCount}</span>
                <button
                  onClick={() => setRoomsCount(Math.min(5, roomsCount + 1))}
                  className="w-7 h-7 rounded-full bg-white border border-gray-300 flex items-center justify-center font-bold text-sm"
                >
                  +
                </button>
              </div>
            </div>

            {/* Promo Code Form */}
            <form onSubmit={handleApplyPromo} className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-gray-500 block">Promotional Code</label>
              <div className="flex space-x-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    aria-label="Promo code" value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Try LUXURY15"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-semibold uppercase focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
              {promoMessage && (
                <span className={`text-[11px] block mt-1 ${appliedPromo ? 'text-emerald-700 font-semibold' : 'text-rose-600'}`}>
                  {promoMessage}
                </span>
              )}
            </form>

            {/* Selected Room Pill */}
            {selectedRoom && (
              <div className="p-3.5 rounded-2xl bg-forest-50/80 border border-forest-200 text-xs">
                <span className="text-[10px] font-bold uppercase text-forest-700 block">Selected Suite</span>
                <span className="font-bold text-forest-950 block mt-0.5">{selectedRoom.name}</span>
                <span className="text-[11px] text-forest-800/80 block mt-0.5">
                  Rate plan: {selectedPlan?.name || 'Standard Flexible'}
                </span>
              </div>
            )}

            <p className="text-xs text-forest-800" aria-live="polite">{quoteError || (quote ? `${availableRooms} rooms available for your dates. Prices are in USD; currency conversion is indicative.` : 'Calculating live quote...')}</p>
            <a className="text-xs underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${property.latitude}&mlon=${property.longitude}#map=15/${property.latitude}/${property.longitude}`}>View property map</a>
            {/* Price Breakdown Calculation */}
            <div className="space-y-2 text-xs text-gray-600 pt-2 border-t border-gray-100">
              <div className="flex justify-between">
                <span>Room subtotal ({nights > 0 ? `${nights} night${nights > 1 ? 's' : ''}` : 'stay'})</span>
                <span>{quote ? formatPrice(rawSubtotal) : (quoteError ? 'Unavailable' : 'Calculating...')}</span>
              </div>
              {planDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Rate plan discount (-{planDiscountPct}%)</span>
                  <span>-{formatPrice(planDiscountAmount)}</span>
                </div>
              )}
              {promoDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Promo {appliedPromo} (-{promoDiscountPct}%)</span>
                  <span>-{formatPrice(promoDiscountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Estimated taxes & fees (12%)</span>
                <span>{quote ? formatPrice(estimatedTax) : (quoteError ? 'Unavailable' : '—')}</span>
              </div>
              <div className="flex justify-between">
                <span>Concierge & service fee (5%)</span>
                <span>{quote ? formatPrice(estimatedServiceFee) : (quoteError ? 'Unavailable' : '—')}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-100 text-sm font-bold text-forest-950">
                <span>Total Due</span>
                <span>{quote && estimatedTotal > 0 ? formatPrice(estimatedTotal) : (quoteError ? 'Pricing unavailable' : 'Calculating...')}</span>
              </div>
            </div>

            {holdError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{holdError}</span>
              </div>
            )}

            {/* Primary Action Button */}
            <button
              onClick={handleCreateHold}
              disabled={isHolding || !selectedRoomId || !quote || !(estimatedTotal > 0) || Boolean(quoteError) || availableRooms < roomsCount}
              className="w-full py-4 rounded-2xl bg-forest-900 hover:bg-forest-800 text-ivory-50 font-bold text-sm shadow-xl hover:shadow-2xl transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {isHolding ? (
                <span>Locking Inventory...</span>
              ) : (
                <>
                  <span>Reserve & Hold for 15 Min</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-center space-x-2 text-[11px] text-gray-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Zero risk: Hold releases automatically without charge</span>
            </div>

          </div>
        </div>

      </div>

      {/* 4. Room Comparison Modal (Assessment 01) */}
      <AnimatePresence>
        {isComparisonOpen && (
          <div role="dialog" aria-modal="true" aria-label="Room comparison" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-8 shadow-2xl border border-ivory-300 relative space-y-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div>
                  <h3 className="font-serif text-2xl font-bold text-forest-950">
                    Suite & Pavilion Comparison
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Side-by-side comparison of features, capacities, and base rates.
                  </p>
                </div>
                <button
                  onClick={() => setIsComparisonOpen(false)}
                  className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {property.rooms?.map((room: any) => (
                  <div
                    key={room.id}
                    className="p-6 rounded-3xl border border-ivory-300 bg-ivory-50/40 space-y-4"
                  >
                    <img
                      src={room.images?.[0] || property.hero_image}
                      alt={room.name}
                      className="w-full h-40 object-cover rounded-2xl"
                    />
                    <div>
                      <h4 className="font-serif text-lg font-bold text-forest-950">{room.name}</h4>
                      <span className="font-serif text-xl font-bold text-forest-900 block mt-1">
                        {formatPrice(room.base_price_per_night)} / night
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-gray-700">
                      <div className="flex justify-between py-1 border-b border-gray-200">
                        <span className="font-semibold text-gray-500">Suite Size</span>
                        <span>{room.room_size_sqm} m²</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-gray-200">
                        <span className="font-semibold text-gray-500">Bed Configuration</span>
                        <span>{room.bed_config}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-gray-200">
                        <span className="font-semibold text-gray-500">Max Capacity</span>
                        <span>{room.max_guests} Guests</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-gray-200">
                        <span className="font-semibold text-gray-500">Rate Plans</span>
                        <span>{room.ratePlans?.length || 1} options</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedRoomId(room.id);
                        setIsComparisonOpen(false);
                        toast(`Selected ${room.name}`, 'info');
                      }}
                      className="w-full py-2.5 rounded-xl bg-forest-900 text-ivory-50 text-xs font-semibold hover:bg-forest-800 transition-colors"
                    >
                      Select This Suite
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
