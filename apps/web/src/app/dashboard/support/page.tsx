'use client';

import { useDialog } from '@/lib/use-dialog';
import { useCallback } from 'react';
import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import {
  Headphones,
  Search,
  ShieldAlert,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  User,
  Calendar,
  DollarSign,
  Clock,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function SupportDashboard() {
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Forced Refund Modal State
  const [selectedBooking, setSelectedBooking] = useState<any | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('Agent manual compensation');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchSupportBookings();
  }, [statusFilter]);

  const fetchSupportBookings = async () => {
    setLoading(true);
    try {
      const res = await api.getSupportReservations(searchQuery || undefined, statusFilter || undefined);
      if (res?.data) {
        setBookings(res.data);
      }
    } catch (e) {
      console.warn('Failed to load support bookings:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSupportBookings();
  };

  const handleForceRefund = async () => {
    if (!selectedBooking) return;
    setActionLoading(true);
    try {
      const res = await api.forceRefund(
        selectedBooking.id,
        refundAmount ? parseFloat(refundAmount) : undefined,
        refundReason
      );
      if (res?.success) {
        toast(`Dispute resolved. Refund of ${formatPrice(res.data.refundAmount)} processed (Ref: ${res.data.refundReference})`, 'success');
        setSelectedBooking(null);
        await fetchSupportBookings();
      }
    } catch (err: any) {
      toast(err.message || 'Refund override failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  useDialog(!!selectedBooking, useCallback(() => setSelectedBooking(null), []));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="border-b border-ivory-300 pb-6">
        <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-800 bg-indigo-100 px-3 py-1 rounded-full">
          Booking Support Console (Assessment 04 & 15)
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950 mt-2">
          Global Reservation Resolution Desk
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Support Agent: {user?.fullName} • Cross-property search, dispute management, payment reconciliation, and controlled recovery.
        </p>
      </div>

      {/* Global Search Bar */}
      <div className="bg-white p-6 rounded-3xl border border-ivory-300 shadow-sm space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Reference (TS-2026-...), Guest Name, or Email..."
              className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="REFUNDED">REFUNDED</option>
          </select>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-2xl bg-forest-900 text-ivory-50 text-xs font-semibold hover:bg-forest-800 transition-colors shadow"
          >
            Filter
          </button>
        </form>
      </div>

      {/* Bookings Table */}
      <div className="bg-white rounded-3xl border border-ivory-300 overflow-hidden shadow-sm">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-forest-950">
            System Reservations ({bookings.length})
          </h2>
          <span className="text-[11px] text-gray-400">Synchronized with PostgreSQL</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 text-gray-400 uppercase tracking-wider text-[10px] border-b border-gray-100">
                <th className="p-4">Reference</th>
                <th className="p-4">Guest</th>
                <th className="p-4">Sanctuary</th>
                <th className="p-4">Stay Dates</th>
                <th className="p-4">Settlement</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400">Searching global records...</td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400">No reservations match query.</td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="p-4 font-mono font-bold text-forest-900">{b.booking_reference}</td>
                    <td className="p-4">
                      <div className="font-semibold text-gray-900">{b.guest_details?.fullName}</div>
                      <div className="text-[10px] text-gray-400">{b.guest_details?.email}</div>
                    </td>
                    <td className="p-4 text-gray-700 font-medium">{b.propertyTitle || 'Sanctuary'}</td>
                    <td className="p-4 text-gray-600">{b.check_in_date} – {b.check_out_date}</td>
                    <td className="p-4 font-semibold text-gray-900">
                      {formatPrice(b.pricing?.totalAmount || 0)}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        b.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.status === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedBooking(b);
                          setRefundAmount(String(b.pricing?.totalAmount || 0));
                        }}
                        className="px-3 py-1 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-900 font-semibold text-[11px] transition-colors border border-forest-200 cursor-pointer"
                      >
                        Resolve / Refund
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Force Refund Modal */}
      <AnimatePresence>
        {selectedBooking && (
          <div role="dialog" aria-modal="true" aria-label="Refund booking" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-ivory-300 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <h3 className="font-serif text-xl font-bold text-forest-950 flex items-center space-x-2">
                  <ShieldAlert className="w-5 h-5 text-indigo-600" />
                  <span>Override Refund Operation</span>
                </h3>
                <button onClick={() => setSelectedBooking(null)} className="p-1 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed">
                Booking <strong className="font-mono">{selectedBooking.booking_reference}</strong> ({selectedBooking.guest_details?.fullName}).
                Process manual refund callback directly to gateway provider.
              </p>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Refund Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Reason for Audit Log</label>
                  <textarea
                    rows={2}
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  onClick={() => setSelectedBooking(null)}
                  className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Dismiss
                </button>
                <button
                  onClick={handleForceRefund}
                  disabled={actionLoading}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {actionLoading ? 'Processing...' : 'Execute Override'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
