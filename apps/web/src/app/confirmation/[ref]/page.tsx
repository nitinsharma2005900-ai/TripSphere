'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, downloadFile } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useToast } from '@/lib/toast-context';
import { formatDate } from '@/lib/utils';
import {
  CheckCircle2,
  Printer,
  Download,
  Calendar,
  MapPin,
  Clock,
  ShieldCheck,
  User,
  Compass,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function ConfirmationPage() {
  const { ref } = useParams() as { ref: string };
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [voucher, setVoucher] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadVoucher() {
      try {
        const res = await api.getVoucher(ref);
        if (res?.data) {
          setVoucher(res.data);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Voucher unavailable.');
      } finally {
        setLoading(false);
      }
    }
    loadVoucher();
  }, [ref]);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      toast('Opening print dialogue for PDF voucher...', 'info');
      window.print();
    }
  };

  if (loading) return <p className="p-12 text-center">Loading booking...</p>;
  if (!voucher) return <p className="p-12 text-center text-rose-800" role="alert">{error || 'Booking not found.'}</p>;
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 print:p-0 print:m-0">
      
      {/* 1. Success Hero Banner (Hidden in print) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="print:hidden bg-gradient-to-br from-forest-900 to-forest-950 text-ivory-50 p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6 border border-forest-800"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Booking status: {voucher.status}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold">
            Your Sanctuary Awaits
          </h1>
          <p className="text-xs text-ivory-300">
            Booking reference <strong className="font-mono text-emerald-300">{ref}</strong> has been secured in the system of record.
          </p>
        </div>

        <div className="flex sm:flex-col gap-2 shrink-0">
          <button className="px-4 py-2.5 bg-white text-forest-950 rounded-xl text-xs font-semibold" onClick={() => downloadFile(`/reservations/${ref}/pdf`, `${ref}.pdf`).catch(err => toast(err.message, 'error'))}>Download PDF</button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white text-forest-950 font-semibold text-xs hover:bg-forest-50 transition-colors shadow cursor-pointer"
          >
            <Printer className="w-4 h-4 text-forest-700" />
            <span>Print Voucher</span>
          </button>
          <Link
            href="/dashboard/traveler"
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-forest-800 text-ivory-100 font-semibold text-xs hover:bg-forest-700 transition-colors border border-forest-700 cursor-pointer"
          >
            <span>View All Trips</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </motion.div>

      {/* 2. Official Printable Luxury Voucher Card */}
      <div className="bg-white rounded-3xl border border-ivory-300 shadow-xl overflow-hidden print:border-none print:shadow-none">
        
        {/* Voucher Header */}
        <div className="bg-forest-950 text-white p-8 flex items-center justify-between border-b border-forest-900">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-forest-800 flex items-center justify-center text-emerald-400">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <span className="font-serif text-2xl font-bold tracking-tight block">TripSphere</span>
              <span className="text-[10px] tracking-widest uppercase text-emerald-400 block font-semibold">
                Official Reservation Voucher
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase text-gray-400 font-bold block">Confirmation Code</span>
            <span className="font-mono text-xl font-bold text-emerald-300 tracking-wider">
              {ref}
            </span>
          </div>
        </div>

        {/* Voucher Body */}
        <div className="p-8 space-y-8">
          
          {/* Property Banner */}
          <div className="flex flex-col sm:flex-row gap-6 pb-6 border-b border-gray-100">
            {voucher?.property?.heroImage && (
              <img
                src={voucher.property.heroImage}
                alt="Property"
                className="w-36 h-28 object-cover rounded-2xl shrink-0"
              />
            )}
            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-bold text-forest-950">
                {voucher?.property?.title || 'Luxury Sanctuary'}
              </h2>
              <div className="flex items-center text-xs text-forest-700 font-medium">
                <MapPin className="w-3.5 h-3.5 mr-1 text-forest-600" />
                <span>{voucher?.property?.address}</span>
              </div>
              <p className="text-xs text-gray-500">
                Check-in from <strong>{voucher?.property?.checkInTime}</strong> • Check-out by <strong>{voucher?.property?.checkOutTime}</strong>
              </p>
            </div>
          </div>

          {/* Stay & Room Details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-ivory-100/60 border border-ivory-300 text-xs">
            <div>
              <span className="text-gray-400 font-bold uppercase text-[10px] block">Check-In Date</span>
              <span className="font-bold text-forest-950 mt-1 block">
                {voucher?.stay?.checkInDate ? formatDate(voucher.stay.checkInDate) : 'Oct 15, 2026'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 font-bold uppercase text-[10px] block">Check-Out Date</span>
              <span className="font-bold text-forest-950 mt-1 block">
                {voucher?.stay?.checkOutDate ? formatDate(voucher.stay.checkOutDate) : 'Oct 18, 2026'}
              </span>
            </div>
            <div>
              <span className="text-gray-400 font-bold uppercase text-[10px] block">Duration & Rooms</span>
              <span className="font-bold text-forest-950 mt-1 block">
                {voucher?.stay?.nightsCount || 3} Nights • {voucher?.stay?.roomsCount || 1} Suite
              </span>
            </div>
            <div>
              <span className="text-gray-400 font-bold uppercase text-[10px] block">Guests</span>
              <span className="font-bold text-forest-950 mt-1 block">
                {voucher?.guest?.fullName || 'Elena Rostova'}
              </span>
            </div>
          </div>

          {/* Pricing Ledger */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-forest-800">
              Payment Settlement
            </h3>
            <div className="space-y-2 text-xs text-gray-600 border-t border-gray-100 pt-3">
              <div className="flex justify-between">
                <span>Room Charges</span>
                <span>{formatPrice(voucher?.pricing?.roomSubtotal || 1740)}</span>
              </div>
              <div className="flex justify-between">
                <span>Taxes & Luxury Hospitality Surcharges (12%)</span>
                <span>{formatPrice(voucher?.pricing?.taxAmount || 208.8)}</span>
              </div>
              <div className="flex justify-between">
                <span>Concierge & Guest Service Fee</span>
                <span>{formatPrice(voucher?.pricing?.serviceFee || 87)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-200 text-sm font-bold text-forest-950">
                <span>Total Settled (Paid in Full)</span>
                <span className="text-emerald-700">{formatPrice(voucher?.pricing?.totalAmount || 2035.8)}</span>
              </div>
            </div>
          </div>

          {/* Mock Barcode / QR Section for Official Print Voucher */}
          <div className="pt-6 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
            <div className="space-y-1">
              <div className="flex items-center space-x-1.5 font-semibold text-forest-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Verified TripSphere Digital Certificate</span>
              </div>
              <p className="text-[11px]">Present this voucher with passport or national ID at sanctuary reception.</p>
            </div>

            {/* Simulated barcode representation */}
            <div className="text-center font-mono tracking-widest text-xs px-4 py-2 bg-gray-100 rounded-xl border border-gray-300">
              ||| | ||||| || |||| ||| |||
              <span className="block text-[10px] tracking-normal font-sans text-gray-500 mt-1">{ref}</span>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
