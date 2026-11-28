'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import {
  Clock,
  ShieldCheck,
  CreditCard,
  User,
  Mail,
  Phone,
  FileText,
  AlertCircle,
  Lock,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const holdId = searchParams.get('holdId');
  const router = useRouter();
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [hold, setHold] = useState<any>(null);
  const [holdLoading, setHoldLoading] = useState(true);
  // 15-minute countdown timer
  const [secondsRemaining, setSecondsRemaining] = useState<number>(900); // 15 mins default
  const [isExpired, setIsExpired] = useState(false);

  // Form states
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [specialRequests, setSpecialRequests] = useState('Quiet suite facing gardens.');
  
  // Payment card states
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExp, setCardExp] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('123');

  // Promo Code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(prev => prev || user.fullName || '');
    setEmail(prev => prev || user.email || '');
    setPhone(prev => prev || user.phone || '');
  }, [user]);

  useEffect(() => {
    if (!holdId) { setError('Select a property and create a hold first.'); setHoldLoading(false); return; }
    api.getHold(holdId).then(res => { setHold(res.data); setAppliedPromo(res.data.promo_code); }).catch(err => setError(err.message)).finally(() => setHoldLoading(false));
  }, [holdId]);
  useEffect(() => {
    if (!hold) return;
    const tick = () => { const seconds = Math.max(0, Math.floor((Date.parse(hold.expires_at) - Date.now()) / 1000)); setSecondsRemaining(seconds); setIsExpired(seconds === 0 || hold.status !== 'ACTIVE'); };
    tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer);
  }, [hold]);
  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const progressPercent = (secondsRemaining / 900) * 100;
  const baseTotal = hold?.pricing?.roomSubtotal || 0;
  const discountAmount = hold?.pricing?.discountAmount || 0;
  const taxAmount = hold?.pricing?.taxAmount || 0;
  const finalTotal = hold?.pricing?.totalAmount || 0;
  const serviceFee = hold?.pricing?.serviceFee || 0;
  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault(); if (!holdId) return;
    try { const res = await api.updateHold(holdId, promoInput.trim().toUpperCase()); setHold(res.data); setAppliedPromo(res.data.promo_code); toast('Server quote updated.', 'success'); }
    catch (err: any) { toast(err.message, 'error'); }
  };

  const handleConfirmReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holdId) {
      setError('Hold session ID missing. Please return to property details to reserve.');
      return;
    }

    if (isExpired) {
      setError('Your 15-minute hold has expired. Please select your dates again.');
      return;
    }

    if (!hold?.pricing || !(finalTotal > 0)) {
      setError('Pricing for this hold is unavailable or invalid. Please return to the property and request a new quote.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await api.confirmReservation({
        holdId,
        idempotencyKey: `pay_${holdId}_${cardNumber.replace(/ /g, '').slice(-4)}`,
        guestDetails: {
          fullName,
          email,
          phone,
          specialRequests
        },
        paymentDetails: {
          cardNumber,
          cardExpMonth: cardExp.split('/')[0] || '12',
          cardExpYear: '20' + (cardExp.split('/')[1] || '28'),
          cardCvc
        }
      });

      if (res?.data?.booking_reference) {
        toast('Reservation successfully authorized & confirmed!', 'success');
        router.push(`/confirmation/${res.data.booking_reference}`);
      } else { throw new Error('Confirmation did not return a booking reference.'); }
    } catch (err: any) {
      setError(err.message || 'Payment or confirmation failed. Please check payment details.');
      toast(err.message || 'Authorization failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (holdLoading) return <p className="p-12 text-center">Loading your reserved room...</p>;
  if (!hold) return <div className="p-12 text-center text-rose-800" role="alert">{error || 'Hold unavailable.'}<a className="block underline mt-4" href="/properties">Choose your dates again</a></div>;
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* 1. 15-Minute Countdown Banner */}
      <div className={`p-5 rounded-3xl border transition-all shadow-md ${
        isExpired
          ? 'bg-rose-50 border-rose-300 text-rose-900'
          : 'bg-emerald-950 text-ivory-50 border-emerald-900'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isExpired ? 'bg-rose-200 text-rose-800' : 'bg-emerald-800 text-emerald-300'
            }`}>
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold">
                {isExpired ? 'Inventory Hold Expired' : 'Exclusive 15-Minute Inventory Hold'}
              </h2>
              <p className="text-xs opacity-80">
                {isExpired
                  ? 'Your temporary room lock has been released back into the pool.'
                  : 'Rooms are locked exclusively for you. Complete reservation before timeout.'}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase font-bold tracking-widest opacity-70 block">Time Left</span>
            <span className="font-mono text-2xl font-bold tracking-wider">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        {!isExpired && (
          <div className="w-full h-1.5 bg-emerald-900 rounded-full mt-4 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-1000"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </div>

      {/* 2. Main Form & Order Overview */}
      <form onSubmit={handleConfirmReservation} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Guest & Payment Form */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Guest Details */}
          <div className="bg-white p-7 rounded-3xl border border-ivory-300 space-y-4 shadow-sm">
            <h3 className="font-serif text-xl font-bold text-forest-950 flex items-center space-x-2">
              <User className="w-5 h-5 text-forest-700" />
              <span>Primary Guest Information</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  aria-label="Full name" value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  aria-label="Email address" value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                  Contact Phone Number
                </label>
                <input
                  type="tel"
                  required
                  aria-label="Phone number" value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                  Special Concierge Requests (Optional)
                </label>
                <textarea
                  rows={2}
                  aria-label="Special requests" value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>
            </div>
          </div>

          {/* Sandbox Payment Gateway */}
          <div className="bg-white p-7 rounded-3xl border border-ivory-300 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-forest-950 flex items-center space-x-2">
                <CreditCard className="w-5 h-5 text-forest-700" />
                <span>Payment & Authorization</span>
              </h3>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Sandbox Mode
              </span>
            </div>

            {/* Quick Demo Fill Buttons */}
            <div className="p-3.5 rounded-2xl bg-forest-50/80 border border-forest-200 space-y-2">
              <span className="text-[10px] font-bold uppercase text-forest-800 tracking-wider block">
                Quick Test Sandbox Cards (Assessment 08)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCardNumber('4242 4242 4242 4242');
                    setCardExp('12/28');
                    setCardCvc('123');
                    toast('Visa test card selected', 'info');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white border border-forest-300 text-[11px] font-semibold text-forest-900 hover:bg-forest-100 cursor-pointer"
                >
                  Visa Success (...4242)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardNumber('5555 5555 5555 4444');
                    setCardExp('10/27');
                    setCardCvc('888');
                    toast('Mastercard test card selected', 'info');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white border border-forest-300 text-[11px] font-semibold text-forest-900 hover:bg-forest-100 cursor-pointer"
                >
                  Mastercard Success (...4444)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardNumber('4000 0000 0000 0002');
                    setCardExp('09/28');
                    setCardCvc('999');
                    toast('Declined test card selected', 'info');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-rose-100 border border-rose-300 text-[11px] font-semibold text-rose-900 hover:bg-rose-200 cursor-pointer"
                >
                  Simulate Declined Card (...0002)
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                  Card Number
                </label>
                <input
                  type="text"
                  required
                  aria-label="Card number" value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    Expiration (MM/YY)
                  </label>
                  <input
                    type="text"
                    required
                    aria-label="Expiration" value={cardExp}
                    onChange={(e) => setCardExp(e.target.value)}
                    className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    Security CVC
                  </label>
                  <input
                    type="text"
                    required
                    aria-label="CVC" value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    className="w-full p-3 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 text-[11px] text-gray-500 pt-2">
              <Lock className="w-3.5 h-3.5 text-forest-700" />
              <span>TLS 1.3 Encrypted • Idempotent payment callback protection</span>
            </div>
          </div>

        </div>

        {/* Right Col: Order Summary & Confirm Action */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-7 rounded-3xl border border-ivory-300 shadow-lg space-y-6">
            <h3 className="font-serif text-xl font-bold text-forest-950 pb-3 border-b border-gray-100">
              Reservation Summary
            </h3>

            <p className="text-sm font-semibold">{hold.property?.title} / {hold.room?.name}</p>
            <p className="text-xs">{hold.check_in_date} to {hold.check_out_date} / {hold.rooms_count} room(s). Settlement currency: USD.</p>
            {/* Promo Code Input on Checkout */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-gray-500 block">Promotional Voucher</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  aria-label="Promo code" value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="LUXURY15"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs uppercase font-bold focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3 py-2 rounded-xl bg-forest-900 text-white text-xs font-bold"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs text-gray-600">
              <div className="flex justify-between">
                <span>Hold Session Reference</span>
                <span className="font-mono font-bold text-forest-900">{holdId ? holdId.slice(0, 12) + '...' : 'ACTIVE'}</span>
              </div>
              <div className="flex justify-between">
                <span>Status</span>
                <span className="text-emerald-700 font-bold">{hold.status}</span>
              </div>
              <div className="flex justify-between">
                <span>Room Charges</span>
                <span>{formatPrice(baseTotal)}</span>
              </div>
              {appliedPromo && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discounts {appliedPromo || 'Rate plan'}</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Estimated Taxes (12%)</span>
                <span>{formatPrice(taxAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Concierge Fee</span>
                <span>{formatPrice(serviceFee)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-100 text-sm font-bold text-forest-950">
                <span>Total Settled</span>
                <span>{formatPrice(finalTotal)}</span>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isExpired || !hold || holdLoading || !(finalTotal > 0)}
              className="w-full py-4 rounded-2xl bg-forest-900 hover:bg-forest-800 text-ivory-50 font-bold text-sm shadow-xl hover:shadow-2xl transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <span>Authorizing & Confirming...</span>
              ) : (
                <>
                  <span>Authorize & Confirm Booking</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="text-center text-[11px] text-gray-400">
              By confirming, you agree to TripSphere’s luxury hospitality booking policies.
            </div>
          </div>
        </div>

      </form>

    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Initializing secure checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
