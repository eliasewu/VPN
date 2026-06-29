import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, ClientRegistration, KycStatus } from '../types';

const AUTH_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/auth' : '/api/auth';

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  activeTenantId: string | null;
  setActiveTenantId: (id: string | null) => void;
  login: (username: string, password: string) => Promise<'admin' | 'client' | { error: string }>;
  register: (data: ClientRegistration) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isLoading: boolean;
  isSuperAdmin: boolean;
  isClient: boolean;
  registeredClients: User[];
  updateUserKycStatus: (userId: string, status: { tradeLicense: KycStatus; idDocument: KycStatus }) => void;
  addDeposit: (userId: string, amount: number) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'vpnnet_registered_clients';
const SESSION_KEY = 'vpnnet_session';

interface StoredClient extends User { _password: string; _kycTradeLicense?: KycStatus; _kycIdDocument?: KycStatus }

function loadClients(): StoredClient[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch { return []; }
}
function saveClients(clients: StoredClient[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
}
function genId() { return 'usr_' + Math.random().toString(36).substr(2, 9); }

// ── API Helpers ──
async function apiPost(path: string, body: any, token?: string) {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${AUTH_API}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    return await res.json();
  } catch { return null; }
}

async function apiGet(path: string, token: string) {
  try {
    const res = await fetch(`${AUTH_API}${path}`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return await res.json();
  } catch { return null; }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [clients, setClients] = useState<StoredClient[]>(loadClients);

  useEffect(() => { saveClients(clients); }, [clients]);

  // Restore session — try API first, fallback to localStorage
  useEffect(() => {
    const restore = async () => {
      try {
        // Try restoring from localStorage first (fast)
        const s = localStorage.getItem(SESSION_KEY);
        if (s) {
          const d = JSON.parse(s);
          if (d.user && d.token) {
            // Verify token with API
            const result = await apiGet('/me', d.token);
            if (result && result.user) {
              setUser(result.user);
              setToken(d.token);
              if (d.tid) setActiveTenantId(d.tid);
            } else {
              // Token expired — use cached user anyway for offline
              setUser(d.user);
              setToken(d.token);
              if (d.tid) setActiveTenantId(d.tid);
            }
          }
        }
      } catch {}
      setIsLoading(false);
    };
    restore();
  }, []);

  const saveSession = (u: User, t: string, tid?: string | null) =>
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user: u, token: t, tid }));
  const clearSession = () => {
    ['vpnnet_session', 'iptsp_token', 'iptsp_user', 'iptsp_active_tenant'].forEach(k => localStorage.removeItem(k));
  };

  // ── Login: Try API first, fallback to localStorage ──
  const login = async (username: string, password: string): Promise<'admin' | 'client' | { error: string }> => {
    // Try API
    const result = await apiPost('/login', { username, password });
    if (result && result.success) {
      const u: User = {
        id: result.user.id,
        username: result.user.username,
        email: result.user.email,
        role: result.user.role === 'super_admin' || result.user.role === 'tenant_admin' ? result.user.role : 'client',
        balance: result.user.balance,
        lockedBonus: result.user.lockedBonus,
        totalDeposits: result.user.totalDeposits,
        avatar: result.user.avatar,
        createdAt: result.user.createdAt,
      };
      setUser(u);
      setToken(result.token);
      saveSession(u, result.token);
      return result.role === 'admin' ? 'admin' : 'client';
    }

    // Return API error message (e.g., unverified email)
    if (result && result.error) {
      return { error: result.message || 'Login failed' };
    }

    // Fallback to localStorage for backward compatibility
    return new Promise(resolve => {
      setTimeout(() => {
        const uname = username.toLowerCase();
        if ((uname === 'superadmin' || uname === 'admin') && password === 'admin123') {
          const u: User = { id: 'super-1', username: 'superadmin', email: 'info@net2app.com', role: 'super_admin', createdAt: '2024-01-01T00:00:00Z' };
          const t = btoa(JSON.stringify(u));
          setUser(u); setToken(t); saveSession(u, t);
          resolve('admin');
          return;
        }
        const client = clients.find(c => c.email.toLowerCase() === username.toLowerCase() || c.username.toLowerCase() === username.toLowerCase());
        if (client && client._password === password) {
          const u: User = {
            id: client.id, username: client.username, email: client.email,
            role: 'client', balance: client.balance,
            lockedBonus: client.lockedBonus,
            totalDeposits: client.totalDeposits,
            createdAt: client.createdAt,
          };
          const t = btoa(JSON.stringify(u));
          setUser(u); setToken(t); saveSession(u, t);
          resolve('client');
          return;
        }
        resolve({ error: 'Invalid email or password' });
      }, 300);
    });
  };

  // ── Register: Try API first, fallback to localStorage ──
  const register = async (data: ClientRegistration): Promise<{ success: boolean; error?: string }> => {
    const result = await apiPost('/register', { email: data.email, password: data.password, username: data.name || data.email });
    if (result && result.success) {
      return { success: true };
    }
    if (result && result.error) {
      return { success: false, error: result.message || result.error };
    }

    // Fallback to localStorage
    return new Promise(resolve => {
      setTimeout(() => {
        if (clients.find(c => c.email.toLowerCase() === data.email.toLowerCase())) {
          resolve({ success: false, error: 'An account with this email already exists' });
          return;
        }
        const newClient: StoredClient = {
          id: genId(), username: data.email, email: data.email,
          role: 'client', _password: data.password,
          balance: 0, lockedBonus: 10, totalDeposits: 0,
          createdAt: new Date().toISOString(),
        };
        setClients(prev => [...prev, newClient]);
        resolve({ success: true });
      }, 500);
    });
  };

  // ── Add Deposit: Try API first ──
  const addDeposit = async (userId: string, amount: number) => {
    const currentToken = token;
    if (currentToken) {
      const result = await apiPost('/deposit', { amount }, currentToken);
      if (result && result.success) {
        // Update user with server response
        setUser(prev => prev ? { ...prev, balance: result.balance, lockedBonus: result.lockedBonus, totalDeposits: result.totalDeposits } : prev);
        return;
      }
    }

    // Fallback to localStorage
    setClients(prev => prev.map(c => {
      if (c.id === userId) {
        if (amount < 0) {
          const newBalance = Math.max(0, (c.balance || 0) + amount);
          return { ...c, balance: newBalance };
        }
        const newTotal = (c.totalDeposits || 0) + amount;
        let newBalance = (c.balance || 0) + amount;
        let newLocked = c.lockedBonus || 0;
        if (newTotal >= 20 && newLocked > 0) {
          newBalance += newLocked;
          newLocked = 0;
        }
        return { ...c, balance: newBalance, lockedBonus: newLocked, totalDeposits: newTotal };
      }
      return c;
    }));
    if (user && user.id === userId) {
      if (amount < 0) {
        const newBalance = Math.max(0, (user.balance || 0) + amount);
        const updated: User = { ...user, balance: newBalance };
        setUser(updated);
        saveSession(updated, token || '');
      } else {
        const newTotal = (user.totalDeposits || 0) + amount;
        let newBalance = (user.balance || 0) + amount;
        let newLocked = user.lockedBonus || 0;
        if (newTotal >= 20 && newLocked > 0) {
          newBalance += newLocked;
          newLocked = 0;
        }
        const updated: User = { ...user, balance: newBalance, lockedBonus: newLocked, totalDeposits: newTotal };
        setUser(updated);
        saveSession(updated, token || '');
      }
    }
  };

  const updateUserKycStatus = (userId: string, status: { tradeLicense: KycStatus; idDocument: KycStatus }) => {
    setClients(prev => prev.map(c => {
      if (c.id === userId) {
        return { ...c, _kycTradeLicense: status.tradeLicense, _kycIdDocument: status.idDocument };
      }
      return c;
    }));
    if (user && user.id === userId) {
      const updated: User = { ...user, kycTradeLicense: status.tradeLicense, kycIdDocument: status.idDocument };
      setUser(updated);
      saveSession(updated, token || '');
    }
  };

  const logout = () => { clearSession(); setUser(null); setToken(null); setActiveTenantId(null); };

  return (
    <AuthContext.Provider value={{
      isAuthenticated: !!user, user, token, activeTenantId, setActiveTenantId,
      login, register, logout, isLoading,
      isSuperAdmin: user?.role === 'super_admin',
      isClient: user?.role === 'client',
      registeredClients: clients,
      updateUserKycStatus,
      addDeposit,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth within AuthProvider');
  return c;
}
