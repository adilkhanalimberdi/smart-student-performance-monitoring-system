import React, { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './AuthContextDefinition';
import { authService } from '../service/authService';
import { registerUnauthorizedHandler } from '../service/api';
import { TokenRepository } from '../repository/TokenRepository';
import { getUserFromToken, isTokenExpired } from '../utils/jwt';
import { forgetAllAnswers } from '../utils/responseCache';
import type {
  AuthUser,
  LoginRequest,
} from '../types';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    forgetAllAnswers();
    TokenRepository.clearTokens();
    setAccessTokenState(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout();
    });

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [logout]);

  // Restore session from localStorage on application bootstrap
  useEffect(() => {
    const initAuth = async () => {
      try {
        const storedAccessToken = TokenRepository.getAccessToken();
        const storedRefreshToken = TokenRepository.getRefreshToken();

        if (storedAccessToken && !isTokenExpired(storedAccessToken)) {
          const authUser = getUserFromToken(storedAccessToken);
          if (authUser) {
            setUser(authUser);
            setAccessTokenState(storedAccessToken);
            setIsLoading(false);
            return;
          }
        }

        // If access token is expired or missing, try refreshing with refresh token
        if (storedRefreshToken) {
          try {
            const refreshResponse = await authService.refresh({ refreshToken: storedRefreshToken });
            TokenRepository.setTokens(refreshResponse.accessToken, refreshResponse.refreshToken);
            const authUser = getUserFromToken(refreshResponse.accessToken);
            if (authUser) {
              setUser(authUser);
              setAccessTokenState(refreshResponse.accessToken);
            }
          } catch {
            TokenRepository.clearTokens();
            setUser(null);
            setAccessTokenState(null);
          }
        } else {
          TokenRepository.clearTokens();
        }
      } catch {
        TokenRepository.clearTokens();
      } finally {
        setIsLoading(false);
      }
    };

    void initAuth();
  }, []);

  const login = async (request: LoginRequest): Promise<AuthUser> => {
    const authResponse = await authService.login(request);
    // Another account may sign in in this tab: start without the previous one's answers
    forgetAllAnswers();
    TokenRepository.setTokens(authResponse.accessToken, authResponse.refreshToken);

    const authUser = getUserFromToken(authResponse.accessToken);
    if (!authUser) {
      throw new Error('Failed to parse user credentials from token.');
    }

    setAccessTokenState(authResponse.accessToken);
    setUser(authUser);
    return authUser;
  };

  const loginWithSduCode = async (code: string): Promise<AuthUser> => {
    const authResponse = await authService.exchangeSduCode(code);
    // Another account may sign in in this tab: start without the previous one's answers
    forgetAllAnswers();
    TokenRepository.setTokens(authResponse.accessToken, authResponse.refreshToken);

    const authUser = getUserFromToken(authResponse.accessToken);
    if (!authUser) {
      throw new Error('Failed to parse user credentials from token.');
    }

    setAccessTokenState(authResponse.accessToken);
    setUser(authUser);
    return authUser;
  };

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        user,
        isAuthenticated: Boolean(accessToken && user),
        isLoading,
        login,
        loginWithSduCode,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
