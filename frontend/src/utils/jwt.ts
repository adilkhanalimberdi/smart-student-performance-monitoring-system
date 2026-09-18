import type { DecodedJwtPayload, AuthUser, UserRole } from '../types';

export function decodeJwt(token: string): DecodedJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    return {
      sub: parsed.sub,
      role: parsed.role as UserRole,
      fullName: parsed.fullName,
      exp: parsed.exp,
      iat: parsed.iat,
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const decoded = decodeJwt(token);
  if (!decoded || !decoded.exp) {
    return true;
  }
  // Expiration in seconds, current time in ms. Give a 5 second buffer.
  return decoded.exp * 1000 < Date.now() + 5000;
}

export function getUserFromToken(token: string): AuthUser | null {
  const decoded = decodeJwt(token);
  if (!decoded) {
    return null;
  }
  return {
    username: decoded.sub,
    role: decoded.role,
    fullName: decoded.fullName,
  };
}
