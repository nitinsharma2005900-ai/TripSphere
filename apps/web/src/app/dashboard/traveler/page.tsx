'use client';

import { useDialog } from '@/lib/use-dialog';
import { useCallback } from 'react';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { formatDate } from '@/lib/utils';
import {
  Compass,
  Calendar,
  MapPin,
  FileText,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function TravelerDashboard() {
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Cancel Modal State
  const [cancellingBooking, setCancellingBooking] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('Change of itinerary');
  const [cancelLoading, setCancelLoading] = useState(false);

  useEffect(() => {
    fetchReservations();
  }, [user]);

  const fetchReservations = async () => {
    setLoading(true);
    try {
      const res = await api.getReservations();
      if (res?.data) {
        setReservations(res.data);
      }
    } catch (e) {
      console.warn('Failed to fetch reservations:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancellingBooking) return;
    setCancelLoading(true);
    try {
      const res = await api.cancelReservation(cancellingBooking.id, cancelReason);
      if (res?.success) {
        toast(`Reservation ${cancellingBooking.booking_reference} cancelled. Refund of ${formatPrice(res.data.refundAmount)} processed!`, 'success');
        setCancellingBooking(null);
        await fetchReservations();
      }
    } catch (err: any) {
      toast(err.message || 'Failed to cancel reservation', 'error');
    } finally {
      setCancelLoading(false);
    }
  };

  useDialog(!!cancellingBooking, useCallback(() => setCancellingBooking(null), []));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
            Traveler Itinerary Hub
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950 mt-2">
            My Journeys & Reservations
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Welcome back, {user?.fullName || 'Traveler'}. Manage upcoming bookings, vouchers, and refund tracking.
          </p>
        </div>

        <Link
          href="/properties"
          className="px-5 py-2.5 rounded-2xl bg-forest-900 text-ivory-100 text-xs font-semibold hover:bg-forest-800 transition-colors shadow-md flex items-center space-x-2 w-fit cursor-pointer"
        >
          <Compass className="w-4 h-4 text-emerald-300" />
          <span>Discover New Sanctuaries</span>
        </Link>
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center text-xs text-gray-400">Loading your reservations...</div>
        ) : reservations.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-ivory-300 space-y-3 shadow-sm">
            <Calendar className="w-10 h-10 text-gray-300 mx-auto" />
            <h3 className="font-serif text-lg font-bold text-forest-950">No Reservations Yet</h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              You do not have any active or past reservations. Explore our curated properties to reserve your first retreat.
            </p>
          </div>
        ) : (
          reservations.map((b) => (
            <motion.div
              key={b.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start md:items-center justify-between"
            >
              <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                {b.propertyHeroImage && (
                  <img
                    src={b.propertyHeroImage}
                    alt="Prop"
                    className="w-24 h-24 rounded-2xl object-cover shrink-0"
                  />
                )}
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-forest-900 bg-forest-50 px-2.5 py-0.5 rounded-full border border-forest-200">
                      {b.booking_reference}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      b.status === 'CONFIRMED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : b.status === 'CANCELLED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {b.status}
                    </span>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-forest-950">
                    {b.propertyTitle || 'TripSphere Luxury Sanctuary'}
                  </h3>

                  <div className="flex items-center space-x-3 text-xs text-gray-500">
                    <span>{b.roomName || 'Suite'}</span>
                    <span>•</span>
                    <span>{formatDate(b.check_in_date)} – {formatDate(b.check_out_date)}</span>
                  </div>

                  {b.refund_amount > 0 && (
                    <span className="text-[11px] text-emerald-700 font-semibold block">
                      Refund Processed: {formatPrice(b.refund_amount)} (Ref: {b.refund_reference || 'N/A'})
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex sm:flex-col gap-2 w-full sm:w-auto shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100">
                <Link
                  href={`/confirmation/${b.booking_reference}`}
                  className="px-4 py-2 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-900 text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-forest-700" />
                  <span>View Voucher</span>
                </Link>

                {b.status === 'CONFIRMED' && (
                  <button
                    onClick={() => setCancellingBooking(b)}
                    className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel & Refund</span>
                  </button>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Cancellation Confirmation Modal */}
      <AnimatePresence>
        {cancellingBooking && (
          <div role="dialog" aria-modal="true" aria-label="Cancel reservation" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-ivory-300 space-y-5"
            >
              <div className="flex items-center space-x-3 text-rose-700">
                <AlertCircle className="w-6 h-6" />
                <h3 className="font-serif text-xl font-bold text-forest-950">
                  Cancel Reservation
                </h3>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed">
                Are you sure you want to cancel reservation <strong className="font-mono">{cancellingBooking.booking_reference}</strong>?
                According to property policy, eligible refunds will be returned immediately to your original payment card and inventory restored.
              </p>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase text-gray-500">Reason for Cancellation</label>
                <textarea
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 text-xs focus:outline-none"
                />
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  onClick={() => setCancellingBooking(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Keep Booking
                </button>
                <button
                  onClick={handleCancelBooking}
                  disabled={cancelLoading}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {cancelLoading ? 'Processing Refund...' : 'Confirm Cancellation'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
