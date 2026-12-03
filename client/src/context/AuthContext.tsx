import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserProfile } from '../types';
import { apiClient, setStoredToken, getStoredToken } from '../api/client';
import { AuthUser, SheetColumnMapping } from '../types/api';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: (idToken: string) => Promise<UserProfile>;
  register: (payload: { fullName: string; email: string; phone: string; city?: string; password: string }) => Promise<UserProfile>;
  registerHospital: (payload: {
    hospitalName: string;
    email: string;
    contactPerson: string;
    phone: string;
    address: string;
    city?: string;
    state?: string;
    postalCode?: string;
    password: string;
    sheetUrl?: string;
    sheetMapping?: SheetColumnMapping;
    latitude?: number | null;
    longitude?: number | null;
  }) => Promise<{ message: string; hospital: AuthUser }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'lifelink_auth_user';

function mapAuthUserToProfile(u: AuthUser): UserProfile {
  return {
    id: u.id,
    name: u.fullName || u.hospitalName || u.email,
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    role: u.role,
    status: u.status || 'ACTIVE',
    facilityId: u.facilityId || null,
    facilityName: u.hospitalName || 'LifeLink Network Center',
    facilityCity: u.city || 'Metropolis',
    hospitalName: u.hospitalName || null,
    contactPerson: u.contactPerson || null,
    address: u.address || null,
    approvalStatus: u.approvalStatus || null,
    rejectionReason: u.rejectionReason || null,
    createdAt: u.createdAt,
  };
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored) as UserProfile;
      } catch {
        return null;
      }
    }
    return null;
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }, [user]);

  // Attempt to restore live session on initial load if token exists
  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      apiClient.getMe()
        .then((me) => {
          setUser(mapAuthUserToProfile(me));
        })
        .catch(() => {
          // If token expired or invalid, clear stored credentials
          setStoredToken(null);
          setUser(null);
        });
    }
  }, []);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const res = await apiClient.login(email, password);
    setStoredToken(res.token);
    const profile = mapAuthUserToProfile(res.user);
    setUser(profile);
    return profile;
  };

  const loginWithGoogle = async (idToken: string): Promise<UserProfile> => {
    const res = await apiClient.loginWithGoogle(idToken);
    setStoredToken(res.token);
    const profile = mapAuthUserToProfile(res.user);
    setUser(profile);
    return profile;
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    city?: string;
    password: string;
  }): Promise<UserProfile> => {
    const res = await apiClient.register(payload);
    setStoredToken(res.token);
    const profile = mapAuthUserToProfile(res.user);
    setUser(profile);
    return profile;
  };

  const registerHospital = async (payload: {
    hospitalName: string;
    email: string;
    contactPerson: string;
    phone: string;
    address: string;
    city?: string;
    state?: string;
    postalCode?: string;
    password: string;
    sheetUrl?: string;
    sheetMapping?: SheetColumnMapping;
    latitude?: number | null;
    longitude?: number | null;
  }): Promise<{ message: string; hospital: AuthUser }> => {
    return apiClient.registerHospital(payload);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  const refreshUser = async () => {
    const token = getStoredToken();
    if (!token) return;
    const me = await apiClient.getMe();
    setUser(mapAuthUserToProfile(me));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        login,
        loginWithGoogle,
        register,
        registerHospital,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

