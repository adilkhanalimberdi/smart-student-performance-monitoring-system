export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'ADVISOR';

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
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  fullName?: string;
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
