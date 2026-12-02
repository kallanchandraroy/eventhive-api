import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { USER_ROLES, type UserRole } from '../types';
import { AppError } from '../utils/AppError';

const isUserRole = (value: unknown): value is UserRole =>
  typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);

/**
 * Verifies the JWT and attaches { id, role } to req.user.
 * Accepts both `Authorization: Bearer <token>` and `Authorization: <token>`.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization?.trim();
  if (!header) {
    throw new AppError(401, 'Authentication token is missing');
  }

  const token = /^bearer\s+/i.test(header) ? header.replace(/^bearer\s+/i, '').trim() : header;
  if (!token) {
    throw new AppError(401, 'Authentication token is missing');
  }

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }

  if (typeof decoded === 'string' || typeof decoded.id !== 'number' || !isUserRole(decoded.role)) {
    throw new AppError(401, 'Invalid or expired token');
  }

  req.user = { id: decoded.id, role: decoded.role };
  next();
}

/** Role-based access control. Must run after `authenticate`. */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to perform this action');
    }
    next();
  };
}
