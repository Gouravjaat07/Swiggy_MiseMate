import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchMe, login as apiLogin, logout as apiLogout, registerStudent } from '../api/auth.api';
import { ApiError } from '../api/client';
import type { PreferencesDto, ProfileDto, UserDto } from '../api/types';

interface AuthState {
  user: UserDto | null;
  profile: ProfileDto | null;
  preferences: PreferencesDto | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; displayName: string; campusId?: string; adultConfirmed: true; personalizationConsent?: boolean }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setProfile: (p: ProfileDto | null) => void;
  setPreferences: (p: PreferencesDto | null) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [preferences, setPreferences] = useState<PreferencesDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMe();
      setUser(data.user);
      setProfile(data.profile);
      setPreferences(data.preferences);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'UNAUTHENTICATED' || err.status === 401)) {
        setUser(null);
        setProfile(null);
        setPreferences(null);
      } else {
        setError(err instanceof Error ? err.message : 'Could not restore your session.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await fetchMe(controller.signal);
        setUser(data.user);
        setProfile(data.profile);
        setPreferences(data.preferences);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'REQUEST_CANCELLED') return;
        if (!(err instanceof ApiError && (err.code === 'UNAUTHENTICATED' || err.status === 401))) {
          setError(err instanceof Error ? err.message : 'Could not restore your session.');
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    const data = await apiLogin({ email, password });
    setUser(data.user);
    setProfile(data.profile);
    setPreferences(data.preferences);
  }, []);

  const register = useCallback(async (input: { email: string; password: string; displayName: string; campusId?: string; adultConfirmed: true; personalizationConsent?: boolean }) => {
    setError(null);
    const data = await registerStudent(input);
    setUser(data.user);
    setProfile(data.profile);
    setPreferences(data.preferences);
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
    setProfile(null);
    setPreferences(null);
  }, []);

  const value = useMemo(
    () => ({ user, profile, preferences, loading, error, login, register, logout, refresh, setProfile, setPreferences }),
    [user, profile, preferences, loading, error, login, register, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
