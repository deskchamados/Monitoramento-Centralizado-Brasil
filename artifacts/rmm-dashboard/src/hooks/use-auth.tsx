import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useGetMe, User, setAuthTokenGetter } from '@workspace/api-client-react';
import { useLocation } from 'wouter';

setAuthTokenGetter(() => localStorage.getItem('rmm_token'));

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(localStorage.getItem('rmm_token'));
  const [, setLocation] = useLocation();

  const login = (newToken: string) => {
    localStorage.setItem('rmm_token', newToken);
    setTokenState(newToken);
  };

  const logout = () => {
    localStorage.removeItem('rmm_token');
    setTokenState(null);
    setLocation('/login');
  };

  const { data: user, isLoading, isError } = useGetMe({
    query: {
      enabled: !!token,
      queryKey: ['me', token]
    }
  });

  useEffect(() => {
    if (isError) {
      logout();
    }
  }, [isError]);

  return (
    <AuthContext.Provider value={{ user: user || null, token, login, logout, isLoading: isLoading && !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
