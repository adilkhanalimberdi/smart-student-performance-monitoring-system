export type UserRole = 'STUDENT' | 'ADMIN' | 'ADVISOR';

export interface AuthUser {
  id?: string;
  username: string;
  fullName?: string;
  role: UserRole;
  email?: string;
}

export interface UserResponse {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
}

export interface DecodedJwtPayload {
  sub: string;
  role: UserRole;
  fullName?: string;
  exp: number;
  iat: number;
}

export interface SduLoginCodeRequest {
  code: string;
}

/** Telegram notifications (D35): whether the server can send them and whether this user's chat is connected. */
export interface TelegramStatus {
  isAvailable: boolean;
  isConnected: boolean;
  connectedAt: string | null;
}

/** A one-time link to the bot; pressing Start there connects the chat. */
export interface TelegramLink {
  url: string;
  expiresAt: string;
}
