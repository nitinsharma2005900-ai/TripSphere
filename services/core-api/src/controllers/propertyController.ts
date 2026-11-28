import { stayDates } from '../validation';
import { z } from 'zod';
import { fail } from '../config';
import { Request, Response, NextFunction } from 'express';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from '../db/postgres';
import { AuthenticatedRequest } from '../middleware/auth';
import { InventoryService } from '../services/inventoryService';

export class PropertyController {
  static async listProperties(req: Request, res: Response, next: NextFunction) {
    try {
      const { destination, category, minRating, minPrice, maxPrice, sort, checkInDate, checkOutDate, guestsCount, page, limit } = z.object({
        destination: z.string().max(100).optional(), category: z.string().max(50).optional(),
        minRating: z.coerce.number().min(0).max(10).optional(), minPrice: z.coerce.number().min(0).optional(), maxPrice: z.coerce.number().min(0).optional(),
        sort: z.enum(['recommended','price_asc','price_desc','rating']).default('recommended'), checkInDate: z.string().optional(), checkOutDate: z.string().optional(),
        guestsCount: z.coerce.number().int().min(1).max(50).default(2), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20)
      }).parse(req.query);
      if (Boolean(checkInDate) !== Boolean(checkOutDate)) fail(400, 'Both travel dates are required.');
      if (checkInDate && checkOutDate) stayDates(checkInDate, checkOutDate);
      let properties = Array.from(db.mem.properties.values()).filter(p => p.is_active);

      if (destination) {
        const destStr = String(destination).toLowerCase().trim();
        properties = properties.filter(p => 
          p.city.toLowerCase().includes(destStr) ||
          p.country.toLowerCase().includes(destStr) ||
          p.title.toLowerCase().includes(destStr)
        );
      }

      if (category) {
        properties = properties.filter(p => p.category === category);
      }

      if (minRating) {
        properties = properties.filter(p => p.guest_review_score >= parseFloat(String(minRating)));
      }

      // Populate room types
      const enriched = properties.map(p => {
        const rooms = Array.from(db.mem.room_types.values()).filter(r => r.property_id === p.id);
        const minRate = rooms.length > 0 ? Math.min(...rooms.map(r => r.base_price_per_night)) : 300;
        return {
          ...p,
          startingPrice: minRate,
          roomsCount: rooms.length
        };
      });

      // Filter by price
      let result = enriched;
      if (minPrice) {
        result = result.filter(p => p.startingPrice >= parseFloat(String(minPrice)));
      }
      if (maxPrice) {
        result = result.filter(p => p.startingPrice <= parseFloat(String(maxPrice)));
      }

      if (checkInDate && checkOutDate) {
        const filtered = [];
        for (const p of result) {
          const rooms = Array.from(db.mem.room_types.values()).filter(r => r.property_id === p.id && r.max_guests >= guestsCount);
          for (const room of rooms) {
            const a = await InventoryService.checkAvailability(room.id, checkInDate, checkOutDate);
            if (a.available) { filtered.push(p); break; }
          }
        }
        result = filtered;
      }
      // Sort
      if (sort === 'price_asc') {
        result.sort((a, b) => a.startingPrice - b.startingPrice);
      } else if (sort === 'price_desc') {
        result.sort((a, b) => b.startingPrice - a.startingPrice);
      } else if (sort === 'rating') {
        result.sort((a, b) => b.guest_review_score - a.guest_review_score);
      }

      let recommendationSource = sort === 'recommended' ? 'database' : 'sort';
      if (sort === 'recommended') {
        const scoreFallback = (p: any) =>
          (Number(p.guest_review_score) || 0) * 0.6 +
          (Number(p.star_rating) || 0) * 0.2 +
          (p.featured ? 1.5 : 0) +
          Math.min(1, Math.log10((Number(p.review_count) || 0) + 1) / 3) +
          (p.roomsCount > 0 ? 0.5 : 0);

        if (process.env.NODE_ENV !== 'test' && result.length > 0) {
          try {
            const payload = { destination: destination || null, sort_by: 'recommended', properties: result.map(p => ({
              id: p.id, title: p.title, city: p.city, country: p.country, latitude: p.latitude, longitude: p.longitude,
              star_rating: p.star_rating, guest_review_score: p.guest_review_score, review_count: p.review_count,
              base_price_per_night: p.startingPrice.toFixed(2), category: p.category, amenities: p.amenities,
              available_rooms: Array.from(db.mem.room_types.values()).filter(r => r.property_id === p.id).reduce((a,r) => a+r.total_rooms,0)
            })) };
            const response = await fetch(`${process.env.PRICING_SERVICE_URL || 'http://localhost:8000'}/api/v1/recommendations/search`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000)
            });
            if (response.ok) {
              const ranked = await response.json();
              const byId = new Map(result.map(p => [p.id, p]));
              const mapped = ranked
                .map((r: any) => byId.get(r?.property?.id) ? ({ ...byId.get(r.property.id)!, rankingScore: r.ranking_score }) : null)
                .filter(Boolean);
              if (mapped.length > 0) {
                result = mapped;
                recommendationSource = 'fastapi';
              } else {
                result.sort((a, b) => scoreFallback(b) - scoreFallback(a));
                recommendationSource = 'database_fallback';
              }
            } else {
              result.sort((a, b) => scoreFallback(b) - scoreFallback(a));
              recommendationSource = 'database_fallback';
            }
          } catch {
            result.sort((a, b) => scoreFallback(b) - scoreFallback(a));
            recommendationSource = 'database_fallback';
          }
        } else {
          result.sort((a, b) => scoreFallback(b) - scoreFallback(a));
        }
      }
      return res.json({
        success: true,
        data: result.slice((page-1)*limit, page*limit),
        meta: {
          total: result.length, page, limit,
          recommendationSource,
          query: { destination, category, sort }
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async getPropertyById(req: Request, res: Response, next: NextFunction) {
    try {
      const idOrSlug = req.params.id;
      const property = db.mem.properties.get(idOrSlug) ||
        Array.from(db.mem.properties.values()).find(p => p.slug === idOrSlug);

      if (!property) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Property not found.' }
        });
      }

      const roomTypes = Array.from(db.mem.room_types.values()).filter(r => r.property_id === property.id);
      const roomsWithPlans = roomTypes.map(r => {
        const ratePlans = Array.from(db.mem.rate_plans.values()).filter(rp => rp.room_type_id === r.id);
        return {
          ...r,
          ratePlans
        };
      });

      return res.json({
        success: true,
        data: {
          ...property,
          rooms: roomsWithPlans
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async checkPropertyAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const { propertyId } = req.params;
      const { checkInDate, checkOutDate } = req.query;

      if (!checkInDate || !checkOutDate) {
        return res.status(400).json({
          success: false,
          error: { code: 'MISSING_DATES', message: 'checkInDate and checkOutDate are required (YYYY-MM-DD).' }
        });
      }

      const roomTypes = Array.from(db.mem.room_types.values()).filter(r => r.property_id === propertyId);
      const availabilityList = [];

      for (const room of roomTypes) {
        const check = await InventoryService.checkAvailability(room.id, String(checkInDate), String(checkOutDate));
        availabilityList.push({
          roomId: room.id,
          roomName: room.name,
          basePricePerNight: room.base_price_per_night,
          available: check.available,
          availableRoomsCount: check.minAvailableRooms,
          dailySchedule: check.dates
        });
      }

      return res.json({
        success: true,
        data: {
          propertyId,
          checkInDate,
          checkOutDate,
          roomAvailability: availabilityList
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async createProperty(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const p = z.object({ title: z.string().trim().min(3).max(255), city: z.string().min(2).max(100), country: z.string().min(2).max(100), description: z.string().min(10).max(10000), street: z.string().min(3).max(255), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).passthrough().parse(req.body);
      const id = uuidv4();
      const slug = (p.title || 'luxury-property').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + id.slice(0, 4);

      const newProp = {
        id,
        manager_id: req.user?.id || null,
        title: p.title,
        slug,
        category: p.category || 'LUXURY_RESORT',
        headline: p.headline || 'Luxury Private Estate',
        description: p.description || '',
        star_rating: p.starRating || 5.0,
        guest_review_score: 9.5,
        review_count: 0,
        featured: Boolean(p.featured),
        street: p.street || 'Secluded Way 1',
        city: p.city || 'Kyoto',
        state: p.state || '',
        country: p.country || 'Japan',
        postal_code: p.postalCode || '10001',
        latitude: p.latitude || 35.0116,
        longitude: p.longitude || 135.7681,
        hero_image: p.heroImage || 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80',
        images: p.images || [],
        amenities: p.amenities || ['Spa & Wellness', 'Infinity Pool', 'Butler Service'],
        check_in_time: p.checkInTime || '15:00',
        check_out_time: p.checkOutTime || '11:00',
        cancellation_policy_hours: p.cancellationPolicyHours || 48,
        cancellation_fee_percent: p.cancellationFeePercent || 15.00,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      db.mem.properties.set(newProp.id, newProp);

      return res.status(201).json({
        success: true,
        data: newProp
      });
    } catch (err) {
      next(err);
    }
  }
}
