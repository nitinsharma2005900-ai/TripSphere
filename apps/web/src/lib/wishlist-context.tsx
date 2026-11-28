'use client';

import { api } from './api';
import { useAuth } from './auth-context';
import React, { createContext, useContext, useState, useEffect } from 'react';

export interface WishlistItem {
  id: string;
  title: string;
  city: string;
  country: string;
  heroImage: string;
  startingPrice: number;
  starRating: number;
  guestReviewScore: number;
}

interface WishlistContextType {
  wishlist: WishlistItem[];
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (item: WishlistItem) => Promise<boolean>;
  clearWishlist: () => void;
  count: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  useEffect(() => {
    setWishlist([]);
    if (user) { api.getWishlist().then(res => setWishlist(res.data)).catch(() => {}); return; }
    const saved = localStorage.getItem('tripsphere_wishlist');
    if (saved) {
      try {
        setWishlist(JSON.parse(saved));
      } catch (e) {
        localStorage.removeItem('tripsphere_wishlist');
      }
    }
  }, [user?.id]);

  const isWishlisted = (id: string) => wishlist.some((item) => item.id === id);

  const toggleWishlist = async (item: WishlistItem): Promise<boolean> => {
    let updated: WishlistItem[];
    let added = false;
    if (isWishlisted(item.id)) {
      updated = wishlist.filter((w) => w.id !== item.id);
    } else {
      updated = [...wishlist, item];
      added = true;
    }
    if (user) await api.saveWishlist(item.id, added);
    setWishlist(updated);
    if (!user) localStorage.setItem('tripsphere_wishlist', JSON.stringify(updated));
    return added;
  };

  const clearWishlist = () => {
    setWishlist([]);
    localStorage.removeItem('tripsphere_wishlist');
  };

  return (
    <WishlistContext.Provider
      value={{ wishlist, isWishlisted, toggleWishlist, clearWishlist, count: wishlist.length }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
