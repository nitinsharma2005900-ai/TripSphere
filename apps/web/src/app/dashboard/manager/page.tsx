'use client';

import { useDialog } from '@/lib/use-dialog';
import { useCallback } from 'react';
import React, { useState, useEffect } from 'react';
import { InventoryCalendar } from '@/components/InventoryCalendar';
import { api, API_BASE } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import {
  Briefcase,
  Building,
  TrendingUp,
  Calendar,
  CheckCircle,
  Plus,
  Users,
  DollarSign,
  X,
  Maximize2,
  Bed
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function PropertyManagerDashboard() {
  const { user, token } = useAuth();
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [properties, setProperties] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Room Modal State
  const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
  const [targetPropertyId, setTargetPropertyId] = useState<string>('');
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [maxGuests, setMaxGuests] = useState('2');
  const [bedConfig, setBedConfig] = useState('1 Ultra King Bed');
  const [roomSize, setRoomSize] = useState('75');
  const [totalRooms, setTotalRooms] = useState('5');
  const [basePrice, setBasePrice] = useState('480');
  const [savingRoom, setSavingRoom] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [propsRes, resRes] = await Promise.all([
        api.getManagedProperties(),
        api.getReservations()
      ]);
      if (propsRes?.data) {
        setProperties(propsRes.data);
        if (propsRes.data.length > 0) setTargetPropertyId(propsRes.data[0].id);
      }
      if (resRes?.data) setReservations(resRes.data);
    } catch (e) {
      console.warn('Failed to load manager data:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPropertyId || !roomName || !roomCode || !basePrice) {
      toast('Please fill all required room fields', 'error');
      return;
    }

    setSavingRoom(true);
    try {
      const res = await fetch(`${API_BASE}/properties/${targetPropertyId}/rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: roomName,
          code: roomCode,
          description: roomDesc,
          maxGuests: Number(maxGuests),
          bedConfig,
          roomSizeSqM: Number(roomSize),
          totalRooms: Number(totalRooms),
          basePricePerNight: Number(basePrice),
          currency: 'USD'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast(`Room ${roomName} added. Inventory is available in the calendar.`, 'success');
        setIsAddRoomOpen(false);
        setRoomName('');
        setRoomCode('');
        await loadData();
      } else {
        toast(data?.error?.message || 'Failed to add room', 'error');
      }
    } catch (err: any) {
      toast(err.message || 'Error communicating with server', 'error');
    } finally {
      setSavingRoom(false);
    }
  };

  useDialog(isAddRoomOpen, useCallback(() => setIsAddRoomOpen(false), []));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
            Property Manager Portal
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950 mt-2">
            Hospitality & Inventory Operations
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Manager: {user?.fullName} ({user?.email}) • Managed estates, occupancy, and room allocations.
          </p>
        </div>

        <button
          onClick={() => setIsAddRoomOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-forest-900 text-ivory-100 text-xs font-semibold hover:bg-forest-800 transition-colors shadow flex items-center space-x-2 w-fit cursor-pointer"
        >
          <Plus className="w-4 h-4 text-emerald-300" />
          <span>Add New Room Type</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        <div className="p-5 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-1">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">Managed Estates</span>
          <span className="font-serif text-3xl font-bold text-forest-950">{properties.length}</span>
          <span className="text-[10px] text-emerald-700 font-medium block">All active in portfolio</span>
        </div>
        <div className="p-5 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-1">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">Confirmed Bookings</span>
          <span className="font-serif text-3xl font-bold text-forest-950">{reservations.filter(r => r.status === 'CONFIRMED').length}</span>
          <span className="text-[10px] text-emerald-700 font-medium block">Confirmed stays only</span>
        </div>
        <div className="p-5 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-1">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">Average Daily Rate (ADR)</span>
          <span className="font-serif text-3xl font-bold text-forest-950">{formatPrice(reservations.length ? reservations.reduce((a,r) => a + r.pricing.roomSubtotal,0) / Math.max(1,reservations.reduce((a,r) => a + r.pricing.nightsCount*r.rooms_count,0)) : 0)}</span>
          <span className="text-[10px] text-emerald-700 font-medium block">Based on booked room nights</span>
        </div>
        <div className="p-5 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-1">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">Active Reservations</span>
          <span className="font-serif text-3xl font-bold text-emerald-700">{reservations.filter(r => r.status === 'CONFIRMED').length}</span>
          <span className="text-[10px] text-gray-500 font-medium block">See dated occupancy below</span>
        </div>
      </div>

      {/* Managed Properties Showcase */}
      <div className="bg-white p-7 rounded-3xl border border-ivory-300 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-forest-950">
            Managed Properties & Inventory Calendars
          </h2>
          <span className="text-xs text-gray-400">PostgreSQL Transactional Sync</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {properties.map((p) => (
            <div key={p.id} className="p-4 rounded-2xl border border-gray-200 space-y-3 bg-ivory-50/50">
              <img src={p.hero_image} alt={p.title} className="w-full h-32 object-cover rounded-xl" />
              <div>
                <h4 className="font-serif text-sm font-bold text-forest-950 line-clamp-1">{p.title}</h4>
                <p className="text-[11px] text-gray-500">{p.city}, {p.country}</p>
              </div>
              <div className="flex justify-between items-center text-xs pt-2 border-t border-gray-200">
                <span className="text-gray-600">Base: <strong>{formatPrice(p.startingPrice || 0)}</strong></span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">Active</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <InventoryCalendar properties={properties} />
      {/* Add New Room Modal */}
      <AnimatePresence>
        {isAddRoomOpen && (
          <div role="dialog" aria-modal="true" aria-label="Add room type" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl border border-ivory-300 space-y-6"
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center space-x-2">
                  <Plus className="w-5 h-5 text-forest-700" />
                  <h3 className="font-serif text-xl font-bold text-forest-950">Add Room to Portfolio</h3>
                </div>
                <button onClick={() => setIsAddRoomOpen(false)} className="p-2 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddRoom} className="space-y-4 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Target Property</label>
                  <select
                    value={targetPropertyId}
                    onChange={(e) => setTargetPropertyId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.title} ({p.city})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Suite Name</label>
                    <input
                      type="text"
                      required
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Imperial Panoramic Pavilion"
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Room Code</label>
                    <input
                      type="text"
                      required
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value)}
                      placeholder="IMP-PAN-01"
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Max Guests</label>
                    <input
                      type="number"
                      value={maxGuests}
                      onChange={(e) => setMaxGuests(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Size (m²)</label>
                    <input
                      type="number"
                      value={roomSize}
                      onChange={(e) => setRoomSize(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Rooms Count</label>
                    <input
                      type="number"
                      value={totalRooms}
                      onChange={(e) => setTotalRooms(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Bed Setup</label>
                    <input
                      type="text"
                      value={bedConfig}
                      onChange={(e) => setBedConfig(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">Base Price ($/night)</label>
                    <input
                      type="number"
                      required
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 font-semibold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsAddRoomOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRoom}
                    className="flex-1 py-2.5 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {savingRoom ? 'Allocating Inventory...' : 'Create & Seed Inventory'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
