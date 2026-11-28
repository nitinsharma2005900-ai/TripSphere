import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createSession } from '../services/sessionService';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from '../db/postgres';
import { AuthenticatedRequest } from '../middleware/auth';


export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, fullName, phone } = z.object({ email: z.string().trim().email().max(255), password: z.string().min(10).max(72), fullName: z.string().trim().min(2).max(150), phone: z.string().max(40).optional() }).parse(req.body);
      if (!email || !password || !fullName) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Email, password, and full name are required.' }
        });
      }

      // Check existing email
      const existing = Array.from(db.mem.users.values()).find(
        u => u.email.toLowerCase() === email.toLowerCase()
      );
      if (existing) {
        return res.status(409).json({
          success: false,
          error: { code: 'EMAIL_EXISTS', message: 'An account with this email address already exists.' }
        });
      }

      // Valid roles for public registration: TRAVELER or PROPERTY_MANAGER
      const assignedRole = 'TRAVELER';

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const user = {
        id: uuidv4(),
        email: email.toLowerCase().trim(),
        password_hash: passwordHash,
        full_name: fullName.trim(),
        phone: phone || null,
        role: assignedRole,
        avatar_url: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName)}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      db.mem.users.set(user.id, user);

      const session = createSession(user);
      res.cookie('tripsphere_refresh', session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth', maxAge: 7 * 86400000 });

      return res.status(201).json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            role: user.role,
            avatarUrl: user.avatar_url
          },
          token: session.token
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = z.object({ email: z.string().trim().email().max(255), password: z.string().min(1).max(72) }).parse(req.body);
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' }
        });
      }

      const user = Array.from(db.mem.users.values()).find(
        u => u.email.toLowerCase() === email.toLowerCase().trim()
      );

      if (!user) {
        return res.status(401).json({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }
        });
      }

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        return res.status(401).json({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }
        });
      }

      const session = createSession(user);
      res.cookie('tripsphere_refresh', session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth', maxAge: 7 * 86400000 });

      return res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            role: user.role,
            phone: user.phone,
            avatarUrl: user.avatar_url
          },
          token: session.token
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async getMe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Not authenticated.' }
        });
      }

      const user = db.mem.users.get(req.user.id);
      if (!user) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'User account not found.' }
        });
      }

      return res.json({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          phone: user.phone,
          role: user.role,
          avatarUrl: user.avatar_url,
          createdAt: user.created_at
        }
      });
    } catch (err) {
      next(err);
    }
  }
}
