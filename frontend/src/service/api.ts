import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';
import { TokenRepository } from '../repository/TokenRepository';
import type { ApiResponse, AuthResponse, ErrorResponse } from '../types';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';
const BASE_URL = API_BASE_URL;

/** A failed API call: the message to show plus the HTTP status and the server's error code, when there is one. */
export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, status?: number, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

export const registerUnauthorizedHandler = (handler: (() => void) | null): void => {
  unauthorizedHandler = handler;
};

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = TokenRepository.getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ErrorResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const requestUrl = originalRequest.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/sdu/');
    const isRefreshEndpoint = requestUrl.includes('/auth/refresh');

    if (error.response?.status === 401 && isRefreshEndpoint) {
      TokenRepository.clearTokens();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
      return Promise.reject(new Error('Session expired. Please sign in again.'));
    }

    if (error.response?.status === 401 && !isAuthEndpoint && !originalRequest._retry) {
      const refreshToken = TokenRepository.getRefreshToken();

      if (!refreshToken) {
        TokenRepository.clearTokens();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        return Promise.reject(new Error('Authentication required.'));
      }

      if (isRefreshing) {
          return new Promise<string>((resolve, reject) => {
              failedQueue.push({ resolve, reject });
          })
              .then((token) => {
                  originalRequest.headers.Authorization = `Bearer ${token}`;
                  originalRequest._retry = true;
                  return apiClient(originalRequest);
              })
              .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post<ApiResponse<AuthResponse>>(
          `${BASE_URL}/auth/refresh`,
          { refreshToken },
          { headers: { 'Content-Type': 'application/json' } }
        );

        const newAuthData = refreshResponse.data.data;
        TokenRepository.setTokens(newAuthData.accessToken, newAuthData.refreshToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAuthData.accessToken}`;
        }

        processQueue(null, newAuthData.accessToken);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        TokenRepository.clearTokens();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        return Promise.reject(new Error('Session expired. Please sign in again.'));
      } finally {
        isRefreshing = false;
      }
    }

    if (error.code === 'ERR_NETWORK') {
      toast.error('Unable to connect to the backend server.');
    }

    const data = error.response?.data;
    let errorMessage: string | undefined;

    if (data?.errors && Object.keys(data.errors).length > 0) {
      errorMessage = Object.values(data.errors).join(', ');
    } else if (data?.message) {
      errorMessage = data.message;
    } else if (error.message) {
      errorMessage = error.message;
    } else {
      errorMessage = 'An unexpected error occurred';
    }

    return Promise.reject(new ApiError(errorMessage, error.response?.status, data?.code, data?.details));
  }
);

export default apiClient;
