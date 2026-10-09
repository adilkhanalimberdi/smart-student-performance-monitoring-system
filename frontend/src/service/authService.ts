import apiClient, { API_BASE_URL } from './api';
import type {
  LoginRequest,
  RefreshRequest,
  AuthResponse,
  ApiResponse,
} from '../types';

export const authService = {
  async login(request: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', request);
    return response.data.data;
  },

  async refresh(request: RefreshRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh', request);
    return response.data.data;
  },

  /** Trades the one-time code from the SDU callback redirect for our tokens. */
  async exchangeSduCode(code: string): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/sdu/exchange', { code });
    return response.data.data;
  },

  /** Full-page navigation target: the backend redirects to SDU Platform and binds the attempt to this browser. */
  sduAuthorizeUrl(): string {
    return `${API_BASE_URL}/auth/sdu/authorize`;
  },
};

export default authService;
