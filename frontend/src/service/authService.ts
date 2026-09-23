import apiClient from './api';
import type {
  LoginRequest,
  RegisterRequest,
  RefreshRequest,
  AuthResponse,
  ApiResponse,
} from '../types';

export const authService = {
  async login(request: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', request);
    return response.data.data;
  },

  async register(request: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/register', request);
    return response.data.data;
  },

  async refresh(request: RefreshRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh', request);
    return response.data.data;
  },
};

export default authService;
