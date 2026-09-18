const ACCESS_TOKEN_KEY = 'sspms_access_token';
const REFRESH_TOKEN_KEY = 'sspms_refresh_token';

export class TokenRepositoryClass {
  getAccessToken(): string | null {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setAccessToken(token: string): void {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } catch {
      // storage unavailable
    }
  }

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setRefreshToken(token: string): void {
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
    } catch {
      // storage unavailable
    }
  }

  setTokens(accessToken: string, refreshToken: string): void {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    } catch {
      // storage unavailable
    }
  }

  clearTokens(): void {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // storage unavailable
    }
  }

  hasAccessToken(): boolean {
    return Boolean(this.getAccessToken());
  }

  hasRefreshToken(): boolean {
    return Boolean(this.getRefreshToken());
  }
}

export const TokenRepository = new TokenRepositoryClass();
export default TokenRepository;
