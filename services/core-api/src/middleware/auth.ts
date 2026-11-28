import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@tripsphere/shared-types';
import { db } from '../db/postgres';

import { JWT_SECRET } from '../config';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  sessionId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required. Bearer token missing.' }
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'], issuer: 'tripsphere', audience: 'tripsphere-web' }) as any;
    const session = db.mem.sessions.get(decoded.sid);
    const account = db.mem.users.get(decoded.id);
    if (!session || session.revoked || Date.parse(session.expires_at) <= Date.now() || !account || account.role !== decoded.role) throw new Error('Session revoked');
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      sessionId: decoded.sid,
      fullName: decoded.fullName
    };
    next();
  } catch (err: any) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Token is invalid or expired.' }
    });
  }
}

export function optionalAuthenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'], issuer: 'tripsphere', audience: 'tripsphere-web' }) as any;
      req.user = {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role,
        sessionId: decoded.sid,
      fullName: decoded.fullName
      };
    } catch (e) {
      // Ignore if optional
    }
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' }
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: `Access forbidden for role ${req.user.role}. Required: ${roles.join(', ')}` }
      });
    }
    next();
  };
}

export function requireBookingOwnership(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.' }
    });
  }

  // Admins and Booking Support agents have system-wide review authorization
  if (req.user.role === 'PLATFORM_ADMINISTRATOR' || req.user.role === 'BOOKING_SUPPORT_AGENT') {
    return next();
  }

  const reservationId = req.params.id || req.params.reference || req.params.reservationId || req.body.reservationId;
  const booking = db.mem.reservations.get(reservationId) || 
    Array.from(db.mem.reservations.values()).find(r => r.booking_reference === reservationId);

  if (!booking) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Reservation not found.' }
    });
  }

  // Property managers can view reservations for their properties
  if (req.user.role === 'PROPERTY_MANAGER') {
    const property = db.mem.properties.get(booking.property_id);
    if (property && property.manager_id === req.user.id) {
      return next();
    }
  }

  if (booking.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access denied: You do not own this reservation.' }
    });
  }

  next();
}
