'use client';

import { z } from 'zod';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { UserRole } from '@tripsphere/shared-types';
import {
  Compass,
  Lock,
  Mail,
  User,
  Sparkles,
  ArrowRight,
  Shield,
  Briefcase,
  Headphones
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, register } = useAuth();

  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('TRAVELER');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      z.object({ email:z.string().email(), password:z.string().min(isRegistering ? 10 : 1).max(72) }).parse({email,password});
      if (isRegistering) {
        await register(email, password, fullName, role);
      } else {
        await login(email, password);
      }
      router.push('/');
    } catch (err: any) {
      setError(err instanceof z.ZodError ? err.issues.map(i => i.message).join('; ') : err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-ivory-300 shadow-xl">
        
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-forest-900 flex items-center justify-center text-emerald-400 mx-auto shadow-md">
            <Compass className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-3xl font-bold text-forest-950">
            {isRegistering ? 'Create Your Account' : 'Welcome to TripSphere'}
          </h2>
          <p className="text-xs text-gray-500">
            {isRegistering
              ? 'Join our private luxury hospitality collective'
              : 'Sign in to access your itineraries and portfolio'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegistering && (
            <div>
              <label className="text-[11px] font-bold uppercase text-gray-500 block mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  aria-label="Full name" value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Rostova"
                  className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold uppercase text-gray-500 block mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                aria-label="Email address" value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="traveler@tripsphere.travel"
                className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-gray-500 block mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="password"
                minLength={isRegistering ? 10 : 1}
                maxLength={72}
                required
                aria-label="Password" value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-forest-600"
              />
            </div>
          </div>


          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-ivory-50 text-xs font-bold shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : isRegistering ? 'Complete Registration' : 'Sign In to Account'}
          </button>
        </form>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setIsRegistering(!isRegistering)}
            className="text-xs text-forest-700 hover:underline font-semibold"
          >
            {isRegistering
              ? 'Already have an account? Sign In'
              : "Don't have an account? Register here"}
          </button>
        </div>

      </div>
    </div>
  );
}
