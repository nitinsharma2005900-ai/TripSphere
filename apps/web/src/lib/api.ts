export const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const PRICING_BASE = process.env.NEXT_PUBLIC_PRICING_URL || '/pricing/api/v1';

let refreshInFlight: Promise<string | null> | null = null;
function refreshAccess() {
  if (!refreshInFlight) refreshInFlight = fetch(`${API_BASE}/auth/refresh`, { method:'POST', credentials:'include' }).then(async r => r.ok ? (await r.json()).data.token as string : null).finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}
async function fetcher(url: string, options: RequestInit = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('tripsphere_token') : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
    signal: options.signal || AbortSignal.timeout(60000),
  });

  if (response.status === 401 && token && !url.endsWith('/auth/logout')) {
    const fresh = await refreshAccess();
    if (fresh) { localStorage.setItem('tripsphere_token', fresh); headers.Authorization = `Bearer ${fresh}`; response = await fetch(url, { ...options, headers, credentials: 'include', signal:AbortSignal.timeout(60000) }); }
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.error?.message || data?.detail || `API request failed with status ${response.status}`;
    const error = new Error(message) as any;
    error.status = response.status;
    error.code = data?.error?.code;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  login: (credentials: { email: string; password: string }) =>
    fetcher(`${API_BASE}/auth/login`, { method: 'POST', body: JSON.stringify(credentials) }),
  
  register: (payload: { email: string; password: string; fullName: string; phone?: string; role?: string }) =>
    fetcher(`${API_BASE}/auth/register`, { method: 'POST', body: JSON.stringify(payload) }),
  
  logout: () => fetcher(`${API_BASE}/auth/logout`, { method: 'POST' }),
  getMe: () => fetcher(`${API_BASE}/auth/me`),

  // Properties
  getProperties: (params?: { destination?: string; category?: string; minPrice?: number; maxPrice?: number; minRating?: number; sort?: string; checkInDate?: string; checkOutDate?: string; guestsCount?: number }) => {
    const q = new URLSearchParams();
    if (params?.destination) q.set('destination', params.destination);
    if (params?.category) q.set('category', params.category);
    if (params?.minPrice) q.set('minPrice', String(params.minPrice));
    if (params?.maxPrice) q.set('maxPrice', String(params.maxPrice));
    if (params?.minRating) q.set('minRating', String(params.minRating));
    if (params?.sort) q.set('sort', params.sort);
    if (params?.checkInDate) q.set('checkInDate', params.checkInDate);
    if (params?.checkOutDate) q.set('checkOutDate', params.checkOutDate);
    if (params?.guestsCount) q.set('guestsCount', String(params.guestsCount));
    return fetcher(`${API_BASE}/properties?${q.toString()}`);
  },

  getPropertyById: (id: string) => fetcher(`${API_BASE}/properties/${id}`),

  getPropertyAvailability: (propertyId: string, checkInDate: string, checkOutDate: string) =>
    fetcher(`${API_BASE}/properties/${propertyId}/availability?checkInDate=${checkInDate}&checkOutDate=${checkOutDate}`),

  // Inventory & Holds
  createHold: (payload: {
    roomTypeId: string;
    checkInDate: string;
    checkOutDate: string;
    roomsCount?: number;
    guestsCount?: number;
    ratePlanId?: string;
    promoCode?: string;
  }) => fetcher(`${API_BASE}/inventory/hold`, { method: 'POST', body: JSON.stringify(payload) }),

  releaseHold: (holdId: string) =>
    fetcher(`${API_BASE}/inventory/release`, { method: 'POST', body: JSON.stringify({ holdId }) }),

  getHold: (id: string) => fetcher(`${API_BASE}/inventory/holds/${id}`),
  updateHold: (id: string, promoCode: string) => fetcher(`${API_BASE}/inventory/holds/${id}`, { method: 'PATCH', body: JSON.stringify({ promoCode }) }),
  quote: (payload: any) => fetcher(`${API_BASE}/inventory/quote`, { method: 'POST', body: JSON.stringify(payload) }),
  getWishlist: () => fetcher(`${API_BASE}/me/wishlist`),
  saveWishlist: (id: string, active: boolean) => fetcher(`${API_BASE}/me/wishlist/${id}`, { method: 'PUT', body: JSON.stringify({ active }) }),
  getNotifications: () => fetcher(`${API_BASE}/me/notifications`),
  readNotification: (id: string) => fetcher(`${API_BASE}/me/notifications/${id}`, { method: 'PATCH' }),
  getManagedProperties: () => fetcher(`${API_BASE}/manager/properties`),
  getInventory: (id: string, start?: string) => fetcher(`${API_BASE}/manager/properties/${id}/inventory${start ? '?start=' + start : ''}`),
  updateInventory: (id: string, payload: any) => fetcher(`${API_BASE}/manager/properties/${id}/inventory`, { method: 'PATCH', body: JSON.stringify(payload) }),
  sweepHolds: () => fetcher(`${API_BASE}/inventory/sweep`, { method: 'POST' }),
  // Reservations
  confirmReservation: (payload: {
    holdId: string;
    idempotencyKey?: string;
    guestDetails: { fullName: string; email: string; phone: string; specialRequests?: string };
    paymentDetails?: { cardNumber?: string; cardExpMonth?: string; cardExpYear?: string; cardCvc?: string };
  }) => fetcher(`${API_BASE}/reservations/confirm`, { method: 'POST', body: JSON.stringify(payload) }),

  getReservations: () => fetcher(`${API_BASE}/reservations`),

  getReservationById: (id: string) => fetcher(`${API_BASE}/reservations/${id}`),

  cancelReservation: (id: string, reason?: string) =>
    fetcher(`${API_BASE}/reservations/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),

  getVoucher: (reference: string) => fetcher(`${API_BASE}/reservations/voucher/${reference}`),

  // Support & Admin
  getSupportReservations: (query?: string, status?: string) => {
    const q = new URLSearchParams();
    if (query) q.set('query', query);
    if (status) q.set('status', status);
    return fetcher(`${API_BASE}/support/reservations?${q.toString()}`);
  },

  forceRefund: (reservationId: string, refundAmount?: number, reason?: string) =>
    fetcher(`${API_BASE}/support/force-refund`, { method: 'POST', body: JSON.stringify({ reservationId, refundAmount, reason }) }),

  getAdminAnalytics: () => fetcher(`${API_BASE}/admin/analytics`),

  getAuditLogs: () => fetcher(`${API_BASE}/admin/audit-logs`),

  // FastAPI Pricing & Recommendation Services
  getDestinations: () => fetcher(`${API_BASE}/destinations`).then(r => r.data)
};

export async function downloadFile(path: string, filename: string) {
  const token = localStorage.getItem('tripsphere_token');
  const response = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` }, credentials: 'include' });
  if (!response.ok) throw new Error('Download unavailable. Please sign in and retry.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
