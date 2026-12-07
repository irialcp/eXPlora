import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import type {
  AuthResponse,
  EventCategory,
  LoginRequest,
  RegisterRequest,
  UpdatePreferencesRequest,
  UserDTO,
} from '@explora/shared';
import { ApiError, apiRequest } from '../config/api';

const TOKEN_STORAGE_KEY = 'explora_jwt_token';

interface AuthContextValue {
  user: UserDTO | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  updatePreferences: (
    categories: EventCategory[],
    onboardingCompleted?: boolean
  ) => Promise<UserDTO>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function hydrateSession() {
      try {
        const storedToken = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
        if (!storedToken) {
          return;
        }
        const me = await apiRequest<UserDTO>('/me', { token: storedToken });
        if (mounted) {
          setToken(storedToken);
          setUser(me);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY).catch(() => undefined);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    hydrateSession();
    return () => {
      mounted = false;
    };
  }, []);

  const persistAuth = useCallback(async (auth: AuthResponse) => {
    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, auth.token);
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const payload: LoginRequest = { email, password };
      const auth = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: payload,
      });
      await persistAuth(auth);
    },
    [persistAuth]
  );

  const register = useCallback(
    async (email: string, password: string) => {
      const payload: RegisterRequest = { email, password };
      const auth = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: payload,
      });
      await persistAuth(auth);
    },
    [persistAuth]
  );

  const updatePreferences = useCallback(
    async (categories: EventCategory[], onboardingCompleted = true) => {
      if (!token) {
        throw new Error('Utente non autenticato.');
      }
      const payload: UpdatePreferencesRequest = {
        categories,
        onboardingCompleted,
      };
      const updated = await apiRequest<UserDTO>('/me/preferences', {
        method: 'PATCH',
        body: payload,
        token,
      });
      setUser(updated);
      return updated;
    },
    [token]
  );

  const refreshUser = useCallback(async () => {
    if (!token) {
      return;
    }
    const me = await apiRequest<UserDTO>('/me', { token });
    setUser(me);
  }, [token]);

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY).catch(() => undefined);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        register,
        updatePreferences,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve essere usato dentro AuthProvider');
  }
  return ctx;
}
