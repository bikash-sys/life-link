import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserProfile } from '../types';
import { apiClient, setStoredToken, getStoredToken } from '../api/client';
import { AuthUser } from '../types/api';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: { fullName: string; email: string; phone: string; password: string }) => Promise<UserProfile>;
  registerHospital: (payload: {
    hospitalName: string;
    email: string;
    contactPerson: string;
    phone: string;
    address: string;
    password: string;
  }) => Promise<{ message: string; hospital: AuthUser }>;
  refreshProfile: () => Promise<UserProfile | null>;
  updateLocalUser: (updatedAuthUser: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'lifelink_auth_user';

function mapAuthUserToProfile(u: AuthUser): UserProfile {
  return {
    id: u.id,
    name: u.fullName || u.hospitalName || u.email,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    facilityId: u.facilityId || null,
    facilityName: u.hospitalName || 'LifeLink Network Center',
    facilityCity: 'Metropolis',
    hospitalName: u.hospitalName || null,
    contactPerson: u.contactPerson || null,
    address: u.address || null,
    approvalStatus: u.approvalStatus || null,
    rejectionReason: u.rejectionReason || null,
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
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));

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
      setIsLoading(true);
      apiClient.getMe()
        .then((me) => {
          setUser(mapAuthUserToProfile(me));
        })
        .catch(() => {
          // If token expired or invalid, clear stored credentials
          setStoredToken(null);
          setUser(null);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
  }, []);

  const refreshProfile = async (): Promise<UserProfile | null> => {
    const token = getStoredToken();
    if (!token) return null;
    const me = await apiClient.getMe();
    const profile = mapAuthUserToProfile(me);
    setUser(profile);
    return profile;
  };

  const updateLocalUser = (updatedAuthUser: AuthUser) => {
    setUser(mapAuthUserToProfile(updatedAuthUser));
  };

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const res = await apiClient.login(email, password);
    setStoredToken(res.token);
    const profile = mapAuthUserToProfile(res.user);
    setUser(profile);
    return profile;
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    phone: string;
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
    password: string;
  }): Promise<{ message: string; hospital: AuthUser }> => {
    return apiClient.registerHospital(payload);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        registerHospital,
        refreshProfile,
        updateLocalUser,
        logout,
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

