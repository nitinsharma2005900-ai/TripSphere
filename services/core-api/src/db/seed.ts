import { createHmac, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from './postgres';

export async function seedDatabase() {
  const master = process.env.SEED_PASSWORD || randomBytes(48).toString('hex');
  const privatePassword = (role: string) => process.env.NODE_ENV === 'production' ? createHmac('sha256',master).update(role).digest('base64url') : master;
  const alreadySeeded = db.mem.properties.size > 0;
  if (alreadySeeded && process.env.SYNC_SEED_PASSWORD === 'true') {
    for (const user of db.mem.users.values()) {
      if (['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'].includes(user.id)) user.password_hash = await bcrypt.hash(privatePassword(user.role),10);
    }
  }
  if (!alreadySeeded) console.log('[Seed] Seeding initial TripSphere test and demo data...');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(process.env.NODE_ENV === 'test' ? 'Password123!' : (process.env.SEED_PASSWORD || require('node:crypto').randomBytes(32).toString('hex')), salt);

  // 1. Users
  const users = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'traveler@tripsphere.travel',
      password_hash: passwordHash,
      full_name: 'Elena Rostova',
      phone: '+1 555-019-2831',
      role: 'TRAVELER',
      avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'manager@tripsphere.travel',
      password_hash: passwordHash,
      full_name: 'Marco Vieri',
      phone: '+39 089 872 101',
      role: 'PROPERTY_MANAGER',
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'support@tripsphere.travel',
      password_hash: passwordHash,
      full_name: 'Sarah Chen',
      phone: '+1 800-555-TRIP',
      role: 'BOOKING_SUPPORT_AGENT',
      avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      email: 'admin@tripsphere.travel',
      password_hash: passwordHash,
      full_name: 'Alexander Sterling',
      phone: '+1 555-900-0001',
      role: 'PLATFORM_ADMINISTRATOR',
      avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  ];

  for (const u of users) {
    if (!db.mem.users.has(u.id)) {
      if (process.env.NODE_ENV === 'production') u.password_hash = await bcrypt.hash(privatePassword(u.role),10);
      db.mem.users.set(u.id, u);
    }
  }

  // 2. Luxury Properties
  const properties = [
    {
      id: 'prop-kyoto-zenith',
      manager_id: '22222222-2222-4222-8222-222222222222',
      title: 'Aman Kyoto Sanctuary & Forest Ryokan',
      slug: 'aman-kyoto-sanctuary',
      category: 'HERITAGE_PALACE',
      headline: 'Hidden Secret Forest Pavilion in the Heart of Ancient Kyoto',
      description: 'Set within an untouched 80-acre cedar grove at the foot of Mount Hidari Daimonji, Aman Kyoto celebrates the timeless Japanese aesthetic of wabi-sabi. Featuring naturally heated mineral onsens, authentic kaiseki dining, and tatami-matted suites with hand-blown glass panels framing moss-carpeted gardens.',
      star_rating: 5.0,
      guest_review_score: 9.9,
      review_count: 342,
      featured: true,
      street: '1 Okitayama Washimine-cho, Kita-ku',
      city: 'Kyoto',
      state: 'Kansai',
      country: 'Japan',
      postal_code: '603-8458',
      latitude: 35.0506,
      longitude: 135.7275,
      hero_image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1600&q=85',
      images: [
        'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1528164344705-475426879c0d?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1200&q=80'
      ],
      amenities: ['Natural Hot Springs (Onsen)', 'Kaiseki Dining', 'Tea Ceremony Pavilion', 'Forest Spa', 'Butler Service', 'Complimentary Electric Bicycles'],
      check_in_time: '15:00',
      check_out_time: '12:00',
      cancellation_policy_hours: 72,
      cancellation_fee_percent: 20.00,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    {
      id: 'prop-santorini-canaves',
      manager_id: '22222222-2222-4222-8222-222222222222',
      title: 'Canaves Oia Epitome Caldera Estate',
      slug: 'canaves-oia-epitome',
      category: 'LUXURY_RESORT',
      headline: 'Panoramic Sunset Infinity Overlook Above Oia Fishermans Bay',
      description: 'Carved seamlessly into the dramatic volcanic cliffs of Northern Santorini, Canaves Oia Epitome offers infinity plunge pools, whitewashed stone architecture, and unforgettable Aegean sunset vistas over Ammoudi Bay.',
      star_rating: 5.0,
      guest_review_score: 9.8,
      review_count: 512,
      featured: true,
      street: 'Main Caldera Cliffside Way',
      city: 'Santorini',
      state: 'Cyclades',
      country: 'Greece',
      postal_code: '84702',
      latitude: 36.4618,
      longitude: 25.3753,
      hero_image: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1600&q=85',
      images: [
        'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80'
      ],
      amenities: ['Caldera Infinity Pool', 'Helipad Access', 'Sommelier Wine Cellar', 'Private Catamaran Charters', 'Sunset Terrace Restaurant'],
      check_in_time: '15:00',
      check_out_time: '11:00',
      cancellation_policy_hours: 48,
      cancellation_fee_percent: 15.00,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    {
      id: 'prop-amalfi-monastero',
      manager_id: '22222222-2222-4222-8222-222222222222',
      title: 'Monastero Santa Rosa Hotel & Thermal Spa',
      slug: 'monastero-santa-rosa-amalfi',
      category: 'HERITAGE_PALACE',
      headline: '17th-Century Cliffside Monastery Overlooking the Bay of Salerno',
      description: 'Perched high on the dramatic cliffs of Conca dei Marini between Amalfi and Positano, this restored Dominican monastery features tiered herb gardens, Michelin-starred Italian gastronomy, and an infinity pool hovering above the Mediterranean.',
      star_rating: 5.0,
      guest_review_score: 9.7,
      review_count: 284,
      featured: true,
      street: 'Via Umberto I, 2',
      city: 'Amalfi Coast',
      state: 'Salerno',
      country: 'Italy',
      postal_code: '84010',
      latitude: 40.6186,
      longitude: 14.5684,
      hero_image: 'https://images.unsplash.com/photo-1533900298318-6b8da08a523e?auto=format&fit=crop&w=1600&q=85',
      images: [
        'https://images.unsplash.com/photo-1533900298318-6b8da08a523e?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1200&q=80'
      ],
      amenities: ['Cliffside Infinity Edge', 'Thermal Roman Baths', 'Michelin Star Dining', 'Botanical Gardens', 'Private Riva Yacht'],
      check_in_time: '15:00',
      check_out_time: '11:00',
      cancellation_policy_hours: 72,
      cancellation_fee_percent: 25.00,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    {
      id: 'prop-bali-mandapa',
      manager_id: '22222222-2222-4222-8222-222222222222',
      title: 'Mandapa, A Ritz-Carlton Reserve',
      slug: 'mandapa-ritz-carlton-bali',
      category: 'ECO_LODGE',
      headline: 'Holistic Rainforest Sanctuary Along the Sacred Ayung River',
      description: 'Nestled deep in Ubud’s verdant valley where tranquil rice terraces meet the sacred Ayung River. Offering personalized wellness programs, riverfront bamboo dining pods, and lavish pool villas with dedicated patih (butlers).',
      star_rating: 5.0,
      guest_review_score: 9.9,
      review_count: 489,
      featured: true,
      street: 'Jalan Raya Kedewatan, Banjar Kedewatan',
      city: 'Bali',
      state: 'Ubud',
      country: 'Indonesia',
      postal_code: '80571',
      latitude: -8.4901,
      longitude: 115.2443,
      hero_image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1600&q=85',
      images: [
        'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=1200&q=80'
      ],
      amenities: ['Riverfront Pool', 'Holistic Ayurvedic Spa', 'Private Pool Villas', 'Organic Farm-to-Table', 'Yoga Shala'],
      check_in_time: '14:00',
      check_out_time: '12:00',
      cancellation_policy_hours: 48,
      cancellation_fee_percent: 10.00,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    {
      id: 'prop-zermatt-omnia',
      manager_id: '22222222-2222-4222-8222-222222222222',
      title: 'The Omnia Mountain Lodge & Spa',
      slug: 'the-omnia-zermatt',
      category: 'CHALET',
      headline: 'Modern Alpine Lodge Perched on a Rock High Above Zermatt',
      description: 'Reached through a subterranean tunnel and private glass elevator rising 45 meters through the solid cliff. With unobstructed Matterhorn views, indoor-outdoor heated pool, and Nordic pine minimalism.',
      star_rating: 5.0,
      guest_review_score: 9.8,
      review_count: 310,
      featured: false,
      street: 'Auf dem Fels',
      city: 'Zermatt',
      state: 'Valais',
      country: 'Switzerland',
      postal_code: '3920',
      latitude: 45.9765,
      longitude: 7.7491,
      hero_image: 'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=1600&q=85',
      images: [
        'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=1200&q=80'
      ],
      amenities: ['Matterhorn Views', 'Subterranean Spa', 'Ski-in Ski-out Access', 'Fireplace Library', 'Whiskey & Cigar Bar'],
      check_in_time: '15:00',
      check_out_time: '11:00',
      cancellation_policy_hours: 72,
      cancellation_fee_percent: 30.00,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  ];

  for (const p of properties) {
    if (!db.mem.properties.has(p.id)) {
      db.mem.properties.set(p.id, p);
    }
  }

  // 3. Room Types
  const roomTypes = [
    // Kyoto
    {
      id: 'room-kyoto-pavilion',
      property_id: 'prop-kyoto-zenith',
      name: 'Matsu Forest Villa Pavilion',
      code: 'KYT-MATSU',
      description: 'Freestanding 100-sqm cedar pavilion featuring private natural Hinoki wood onsen bath, tatami lounge, and panoramic glass walls overlooking the moss garden.',
      max_guests: 3,
      bed_config: '1 Ultra King or 2 Traditional Japanese Futons',
      room_size_sqm: 100,
      total_rooms: 6,
      base_price_per_night: 580.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Private Onsen Bath', 'Nespresso Atelier', 'Bose Sound System', 'Floor Heating', 'Mini Bar included'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    {
      id: 'room-kyoto-garden-suite',
      property_id: 'prop-kyoto-zenith',
      name: 'Kaede Garden View Suite',
      code: 'KYT-KAEDE',
      description: 'Elegant suite framed by Japanese maples, stone lanterns, and serene bamboo windchimes. Includes soaking cedar tub and private tea salon.',
      max_guests: 2,
      bed_config: '1 King Bed',
      room_size_sqm: 75,
      total_rooms: 8,
      base_price_per_night: 420.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Garden Courtyard', 'Soaking Cedar Tub', 'Yukata Robes', 'Tea Ceremony Set'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    // Santorini
    {
      id: 'room-santorini-pool-suite',
      property_id: 'prop-santorini-canaves',
      name: 'Caldera Sunset Infinity Pool Suite',
      code: 'SAN-INF-STE',
      description: 'Iconic cave-carved white suite with private heated infinity plunge pool extending directly over the Aegean volcanic caldera.',
      max_guests: 2,
      bed_config: '1 King Caldera Bed',
      room_size_sqm: 85,
      total_rooms: 5,
      base_price_per_night: 750.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Private Infinity Pool', 'Caldera Sunset View', 'Champagne Breakfast', 'Rain Shower'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    // Amalfi
    {
      id: 'room-amalfi-terrace-suite',
      property_id: 'prop-amalfi-monastero',
      name: 'Santa Rosa Monastic Terrace Suite',
      code: 'AMA-SROSA',
      description: 'Historic arched stone chamber with vaulted ceilings, antique Italian furnishings, and private lemon-scented terrace suspended over the sea.',
      max_guests: 2,
      bed_config: '1 Custom Italian King',
      room_size_sqm: 90,
      total_rooms: 4,
      base_price_per_night: 890.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Private Sea Terrace', 'Vaulted Ceilings', 'Complimentary Prosecco', 'Roman Bath Privileges'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    // Bali
    {
      id: 'room-bali-river-villa',
      property_id: 'prop-bali-mandapa',
      name: 'One-Bedroom Ayung River Pool Villa',
      code: 'BAL-RIV-VIL',
      description: 'Secluded 430-sqm private compound with heated lap pool, open-air living pavilion, and private riverside deck overlooking the rushing Ayung River.',
      max_guests: 3,
      bed_config: '1 King Bed + 1 Daybed',
      room_size_sqm: 430,
      total_rooms: 10,
      base_price_per_night: 490.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Private Lap Pool', 'Dedicated Patih (Butler)', 'Outdoor Shower', 'Balinese Pavilion'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
    // Zermatt
    {
      id: 'room-zermatt-matterhorn-suite',
      property_id: 'prop-zermatt-omnia',
      name: 'Matterhorn Cliffside Panorama Suite',
      code: 'ZER-MAT-STE',
      description: 'Warm Nordic-pine alpine suite with floor-to-ceiling Matterhorn views, private fireplace lounge, and direct subterranean spa elevator access.',
      max_guests: 2,
      bed_config: '1 King Alpine Bed',
      room_size_sqm: 85,
      total_rooms: 6,
      base_price_per_night: 680.00,
      currency: 'USD',
      images: [
        'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=1000&q=80'
      ],
      features: ['Matterhorn View Balcony', 'Private Fireplace', 'Subterranean Spa Access', 'Ski Butler'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  ];

  for (const r of roomTypes) {
    if (!db.mem.room_types.has(r.id)) {
      db.mem.room_types.set(r.id, r);
    }
  }

  // 4. Rate Plans
  const ratePlans = [
    {
      id: 'rp-kyoto-flex',
      room_type_id: 'room-kyoto-pavilion',
      name: 'TripSphere Flexible Retreat Rate',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 1
    },
    {
      id: 'rp-kyoto-nonref',
      room_type_id: 'room-kyoto-pavilion',
      name: 'Advance Explorer Saver (Non-Refundable)',
      type: 'NON_REFUNDABLE',
      discount_percent: 15.0,
      free_cancellation: false,
      breakfast_included: true,
      min_nights: 2
    },
    {
      id: 'rp-kyoto-garden-flex',
      room_type_id: 'room-kyoto-garden-suite',
      name: 'Kaede Garden Flexible Rate',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 1
    },
    {
      id: 'rp-santorini-flex',
      room_type_id: 'room-santorini-pool-suite',
      name: 'Caldera Signature Romance Package',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 2
    },
    {
      id: 'rp-amalfi-flex',
      room_type_id: 'room-amalfi-terrace-suite',
      name: 'Amalfi Coastal Flexible Rate',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 1
    },
    {
      id: 'rp-bali-flex',
      room_type_id: 'room-bali-river-villa',
      name: 'Ayung Sanctuary Flexible Rate',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 1
    },
    {
      id: 'rp-zermatt-flex',
      room_type_id: 'room-zermatt-matterhorn-suite',
      name: 'Alpine Peak Flexible Rate',
      type: 'STANDARD_FLEXIBLE',
      discount_percent: 0.0,
      free_cancellation: true,
      breakfast_included: true,
      min_nights: 1
    },
    {
      id: 'rp-zermatt-nonref',
      room_type_id: 'room-zermatt-matterhorn-suite',
      name: 'Early Ski Season Saver (Non-Refundable)',
      type: 'NON_REFUNDABLE',
      discount_percent: 10.0,
      free_cancellation: false,
      breakfast_included: true,
      min_nights: 2
    }
  ];

  for (const rp of ratePlans) {
    if (!db.mem.rate_plans.has(rp.id)) {
      db.mem.rate_plans.set(rp.id, rp);
    }
  }

  // 5. Date-based Inventory for Next 180 Days
  const today = new Date();
  for (const rt of roomTypes) {
    for (let dayOffset = 0; dayOffset < 180; dayOffset++) {
      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      const dateStr = d.toISOString().split('T')[0];
      const key = `${rt.id}_${dateStr}`;
      if (!db.mem.date_inventories.has(key)) {
        db.mem.date_inventories.set(key, {
          id: uuidv4(),
          room_type_id: rt.id,
          date: dateStr,
          total_inventory: rt.total_rooms,
          booked_count: 0,
          held_count: 0,
          base_price: rt.base_price_per_night,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }
    }
  }

  // 6. Sample Completed & Confirmed Booking for Traveler
  const sampleReservation = {
    id: 'res-sample-kyoto-01',
    booking_reference: 'TS-2026-KYT91A',
    user_id: '11111111-1111-4111-8111-111111111111',
    property_id: 'prop-kyoto-zenith',
    room_type_id: 'room-kyoto-pavilion',
    rate_plan_id: 'rp-kyoto-flex',
    hold_id: null,
    check_in_date: '2026-10-14',
    check_out_date: '2026-10-17',
    rooms_count: 1,
    guests_count: 2,
    guest_details: {
      fullName: 'Elena Rostova',
      email: 'traveler@tripsphere.travel',
      phone: '+1 555-019-2831',
      specialRequests: 'High floor pavilion facing maple garden; arrive approx 16:00.'
    },
    pricing: {
      nightsCount: 3,
      roomsCount: 1,
      baseRatePerNight: 580.00,
      roomSubtotal: 1740.00,
      seasonalMultiplier: 1.10,
      discountRate: 0.0,
      discountAmount: 0.0,
      serviceFee: 87.00,
      taxRate: 12.0,
      taxAmount: 208.80,
      cleaningFee: 0.0,
      totalAmount: 2035.80,
      currency: 'USD'
    },
    status: 'CONFIRMED',
    payment_status: 'SUCCEEDED',
    payment_intent_id: 'pi_test_kyoto_demo_987654',
    payment_provider: 'sandbox',
    cancellation_reason: null,
    cancellation_date: null,
    refund_amount: 0.0,
    refund_status: 'NONE',
    refund_reference: null,
    voucher_url: '/api/v1/reservations/res-sample-kyoto-01/voucher',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (process.env.NODE_ENV === 'test') db.mem.reservations.set(sampleReservation.id, sampleReservation);

  console.log('[Seed] Database successfully seeded with 4 users, 5 luxury properties, room types, and 180 days of date inventory.');
}
