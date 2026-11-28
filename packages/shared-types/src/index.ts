export type UserRole = 
  | 'TRAVELER' 
  | 'PROPERTY_MANAGER' 
  | 'BOOKING_SUPPORT_AGENT' 
  | 'PLATFORM_ADMINISTRATOR';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type PropertyCategory = 
  | 'LUXURY_RESORT'
  | 'BOUTIQUE_HOTEL'
  | 'ECO_LODGE'
  | 'VILLA_ESTATE'
  | 'CHALET'
  | 'HERITAGE_PALACE';

export interface PropertyAmenity {
  id: string;
  name: string;
  icon: string;
  category: 'wellness' | 'connectivity' | 'dining' | 'recreation' | 'services';
}

export interface Property {
  id: string;
  managerId: string;
  title: string;
  slug: string;
  category: PropertyCategory;
  headline: string;
  description: string;
  starRating: number;
  guestReviewScore: number;
  reviewCount: number;
  featured: boolean;
  address: {
    street: string;
    city: string;
    state?: string;
    country: string;
    postalCode: string;
    latitude: number;
    longitude: number;
  };
  heroImage: string;
  images: string[];
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicyHours: number; // e.g. 48 hours for free cancellation
  cancellationFeePercent: number; // 0 for free cancellation, or fee %
  createdAt: string;
  updatedAt: string;
}

export interface RoomType {
  id: string;
  propertyId: string;
  name: string;
  code: string;
  description: string;
  maxGuests: number;
  bedConfig: string;
  roomSizeSqM: number;
  totalRooms: number;
  basePricePerNight: number;
  currency: string;
  images: string[];
  features: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RatePlan {
  id: string;
  roomTypeId: string;
  name: string;
  type: 'STANDARD_FLEXIBLE' | 'NON_REFUNDABLE' | 'SEASONAL_SPECIAL' | 'EXTENDED_STAY';
  discountPercent: number;
  freeCancellation: boolean;
  breakfastIncluded: boolean;
  minNights: number;
}

export interface DateInventory {
  id: string;
  roomTypeId: string;
  date: string; // YYYY-MM-DD
  totalInventory: number;
  bookedCount: number;
  heldCount: number;
  availableCount: number;
  basePrice: number;
  isActive: boolean;
}

export type HoldStatus = 'ACTIVE' | 'CONFIRMED' | 'EXPIRED' | 'RELEASED';

export interface InventoryHold {
  id: string;
  roomTypeId: string;
  userId: string;
  idempotencyKey: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  roomsCount: number;
  expiresAt: string; // ISO
  status: HoldStatus;
  ratePlanId?: string;
  quotedPricePerNight: number;
  quotedTaxAmount: number;
  quotedTotalAmount: number;
  currency: string;
  createdAt: string;
}

export type ReservationStatus = 
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'FAILED';

export type PaymentStatus = 
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export interface ReservationGuest {
  fullName: string;
  email: string;
  phone: string;
  specialRequests?: string;
}

export interface PriceBreakdown {
  nightsCount: number;
  roomsCount: number;
  baseRatePerNight: number;
  roomSubtotal: number;
  seasonalMultiplier: number;
  discountRate: number;
  discountAmount: number;
  serviceFee: number;
  taxRate: number;
  taxAmount: number;
  cleaningFee: number;
  totalAmount: number;
  currency: string;
}

export interface Reservation {
  id: string;
  bookingReference: string; // e.g. TS-2026-X89K2A
  userId: string;
  propertyId: string;
  roomTypeId: string;
  ratePlanId?: string;
  holdId?: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  roomsCount: number;
  guestsCount: number;
  guestDetails: ReservationGuest;
  pricing: PriceBreakdown;
  status: ReservationStatus;
  paymentStatus: PaymentStatus;
  paymentIntentId?: string;
  paymentProvider?: string;
  cancellationReason?: string;
  cancellationDate?: string;
  refundAmount?: number;
  refundStatus?: 'NONE' | 'REQUESTED' | 'PROCESSED' | 'REJECTED';
  refundReference?: string;
  voucherUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  entityType: 'RESERVATION' | 'INVENTORY' | 'PAYMENT' | 'PROPERTY' | 'USER';
  entityId: string;
  action: string;
  actorId: string;
  actorRole: UserRole;
  previousState?: any;
  newState?: any;
  ipAddress?: string;
  timestamp: string;
}
