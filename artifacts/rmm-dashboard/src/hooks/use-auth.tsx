import { createContext, useContext, useState, ReactNode } from 'react';
import { useLocation } from 'wouter';
import { setAuthTokenGetter } from '@workspace/api-client-react';

setAuthTokenGetter(() => localStorage.getItem('rmm_token'));

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  role: 'admin' | 'operator' | 'viewer';
  createdAt: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(localStorage.getItem('rmm_token'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    // Decode user from stored token on mount
    const t = localStorage.getItem('rmm_token');
    if (!t) return null;
    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      // Fetch full user info asynchronously after mount
      return null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => !!localStorage.getItem('rmm_token'));
  const [, setLocation] = useLocation();

  // Fetch user info when token changes
  const fetchMe = async (tok: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!res.ok) throw new Error('Unauthorized');
      const data = await res.json();
      setUser(data);
    } catch {
      // Token invalid or expired — force logout
      localStorage.removeItem('rmm_token');
      setTokenState(null);
      setUser(null);
      setLocation('/login');
    } finally {
      setIsLoading(false);
    }
  };

  // On mount, if token exists, validate it
  useState(() => {
    const t = localStorage.getItem('rmm_token');
    if (t) fetchMe(t);
  });

  const login = (newToken: string) => {
    localStorage.setItem('rmm_token', newToken);
    setTokenState(newToken);
    fetchMe(newToken);
  };

  const logout = () => {
    localStorage.removeItem('rmm_token');
    setTokenState(null);
    setUser(null);
    setLocation('/login');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
