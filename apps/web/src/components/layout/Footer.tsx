'use client';

import React from 'react';
import Link from 'next/link';
import { Compass, ShieldCheck, HeartHandshake, Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-forest-950 text-ivory-200 border-t border-forest-900 pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-forest-800 flex items-center justify-center text-emerald-400">
                <Compass className="w-5 h-5" />
              </div>
              <span className="font-serif text-2xl font-bold tracking-tight text-ivory-50">
                TripSphere
              </span>
            </div>
            <p className="text-sm text-ivory-400 leading-relaxed max-w-sm">
              Explore a curated sample hotel catalog. This demonstration uses sandbox payments and synthetic inventory; no real hotel reservation or charge is made.
            </p>
            <div className="pt-2 flex items-center space-x-4 text-xs text-ivory-400">
              <span className="inline-flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Database-protected reservations</span>
              </span>
              <span className="inline-flex items-center space-x-1.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>FastAPI Precision Pricing</span>
              </span>
            </div>
          </div>

          {/* Destinations */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-400 mb-4">
              Destinations
            </h4>
            <ul className="space-y-2.5 text-sm text-ivory-300">
              <li><Link href="/properties?destination=Kyoto" className="hover:text-white transition-colors">Kyoto, Japan</Link></li>
              <li><Link href="/properties?destination=Santorini" className="hover:text-white transition-colors">Santorini, Greece</Link></li>
              <li><Link href="/properties?destination=Amalfi" className="hover:text-white transition-colors">Amalfi Coast, Italy</Link></li>
              <li><Link href="/properties?destination=Bali" className="hover:text-white transition-colors">Bali, Indonesia</Link></li>
              <li><Link href="/properties?destination=Zermatt" className="hover:text-white transition-colors">Zermatt, Switzerland</Link></li>
            </ul>
          </div>

          {/* Sanctuaries */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-400 mb-4">
              Categories
            </h4>
            <ul className="space-y-2.5 text-sm text-ivory-300">
              <li><Link href="/properties?category=HERITAGE_PALACE" className="hover:text-white transition-colors">Heritage Palaces & Ryokans</Link></li>
              <li><Link href="/properties?category=LUXURY_RESORT" className="hover:text-white transition-colors">Caldera Cliffside Resorts</Link></li>
              <li><Link href="/properties?category=ECO_LODGE" className="hover:text-white transition-colors">Rainforest Eco Sanctuaries</Link></li>
              <li><Link href="/properties?category=CHALET" className="hover:text-white transition-colors">Alpine Matterhorn Chalets</Link></li>
            </ul>
          </div>

          {/* Roles & Dashboards */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-400 mb-4">
              Portals
            </h4>
            <ul className="space-y-2.5 text-sm text-ivory-300">
              <li><Link href="/dashboard/traveler" className="hover:text-white transition-colors">Traveler Itineraries</Link></li>
              <li><Link href="/dashboard/manager" className="hover:text-white transition-colors">Property Manager Hub</Link></li>
              <li><Link href="/dashboard/support" className="hover:text-white transition-colors">Booking Support Console</Link></li>
              <li><Link href="/dashboard/admin" className="hover:text-white transition-colors">Platform Admin & Audits</Link></li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="border-t border-forest-900 pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-ivory-500">
          <p>© 2026 TripSphere Platform Inc. All rights reserved. Built for technical cohort evaluation.</p>
          <div className="flex space-x-6 mt-4 md:mt-0">
            <span>Next.js App Router</span>
            <span>FastAPI Pricing Microservice</span>
            <span>PostgreSQL Concurrency Safe</span>
            <span>Vercel Ready</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
