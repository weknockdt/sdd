import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { RpcMiddleware, RpcError } from '../rpc/engine';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export interface TokenPayload {
  userId: string;
  userName: string;
  role: string;
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  // Handle legacy PHP bcrypt format ($2y$ -> $2a$)
  const normalizedHash = hash.replace(/^\$2y\$/, '$2a$');
  return bcrypt.compare(password, normalizedHash);
}

// Methods that don't require authentication
const PUBLIC_METHODS = new Set([
  'auth.login',
  'auth.refreshToken',
  'system.listMethods',
  'system.health',
]);

// Methods restricted to admin role
const ADMIN_ONLY_METHODS = new Set([
  'users.create',
  'users.delete',
  'userGroups.create',
  'userGroups.update',
  'userGroups.delete',
  'establishments.create',
  'establishments.delete',
  'consortium.create',
  'consortium.delete',
  'deliveryZones.create',
  'deliveryZones.delete',
  'businessKind.create',
  'businessKind.delete',
  'management.invoiceGenerate',
  'management.payrollGenerate',
  'dashboard.admin',
  'ai.analyze',
]);

export const authMiddleware: RpcMiddleware = async (method, _params, ctx, next) => {
  if (PUBLIC_METHODS.has(method)) {
    return next();
  }

  if (!ctx.userId) {
    throw RpcError.unauthorized('Authentication required');
  }

  if (ADMIN_ONLY_METHODS.has(method) && ctx.role !== 'admin') {
    throw RpcError.forbidden('Admin access required');
  }

  return next();
};

// Role hierarchy for menu/feature access
export function canAccessFeature(role: string, feature: string): boolean {
  const roleFeatures: Record<string, Set<string>> = {
    admin: new Set([
      'dashboard', 'orders', 'users', 'userGroups', 'consortium',
      'establishments', 'deliveryZones', 'businessKind', 'communications',
      'management', 'adjustments', 'reports', 'ai',
    ]),
    restaurant: new Set(['orders', 'reports']),
    driver: new Set(['orders']),
  };
  return roleFeatures[role]?.has(feature) ?? false;
}
