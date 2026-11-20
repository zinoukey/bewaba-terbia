import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { mapFirebaseAuthError, type AuthDiagnosticError } from '../lib/auth-errors';
import { auth, db } from '../lib/firebase';
import type { AdminUser } from '../types/domain';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'halimmz5@gmail.com';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  adminRole: AdminUser['role'] | null;
  adminPermissions: string[];
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  authDiagnostic: AuthDiagnosticError | null;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  recheckAdminSession: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminUser['role'] | null>(null);
  const [adminPermissions, setAdminPermissions] = useState<string[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authDiagnostic, setAuthDiagnostic] = useState<AuthDiagnosticError | null>(null);

  const evaluateAdminStatus = useCallback(async (currentUser: User | null) => {
    setAuthError(null);
    setAuthDiagnostic(null);
    setUser(currentUser);

    if (!currentUser) {
      setIsAdmin(false);
      setAdminRole(null);
      setAdminPermissions([]);
      setAuthReady(true);
      return;
    }

    if (!currentUser.emailVerified) {
      setIsAdmin(false);
      setAdminRole(null);
      setAdminPermissions([]);
      setAuthError('البريد الإلكتروني لهذا الحساب غير موثق.');
      setAuthReady(true);
      return;
    }

    try {
      const isBootstrapped =
        (currentUser.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      let adminAllowed = isBootstrapped;
      let resolvedRole: AdminUser['role'] | null = isBootstrapped ? 'super_admin' : null;
      let resolvedPermissions: string[] = isBootstrapped ? ['*'] : [];

      if (!adminAllowed) {
        const adminSnap = await getDoc(doc(db, 'adminUsers', currentUser.uid));
        if (adminSnap.exists() && Boolean(adminSnap.data()?.isActive)) {
          adminAllowed = true;
          const data = adminSnap.data();
          resolvedRole =
            data?.role === 'super_admin' || data?.role === 'order_manager'
              ? data.role
              : 'editor';
          resolvedPermissions = Array.isArray(data?.permissions) ? data.permissions : [];
        }
      }

      if (adminAllowed) {
        const token = await currentUser.getIdToken();
        const verifyRes = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const payload = (await verifyRes.json().catch(() => null)) as {
          error?: string;
          admin?: { role?: AdminUser['role']; permissions?: string[] };
        } | null;

        if (!verifyRes.ok) {
          setIsAdmin(false);
          setAdminRole(null);
          setAdminPermissions([]);
          setAuthError(payload?.error || 'تعذر التحقق من صلاحيات المسؤول لدى الخادم.');
          return;
        }

        if (payload?.admin?.role) {
          resolvedRole = payload.admin.role;
        }
        if (Array.isArray(payload?.admin?.permissions)) {
          resolvedPermissions = payload.admin.permissions;
        }
      }

      setIsAdmin(adminAllowed);
      setAdminRole(adminAllowed ? resolvedRole : null);
      setAdminPermissions(adminAllowed ? resolvedPermissions : []);
      if (!adminAllowed) {
        setAuthError('هذا الحساب لا يملك صلاحيات الإدارة المعتمدة.');
      }
    } catch {
      setIsAdmin(false);
      setAdminRole(null);
      setAdminPermissions([]);
      setAuthError('تعذر التحقق من صلاحيات المسؤول.');
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
    getRedirectResult(auth).catch((err) => {
      const diag = mapFirebaseAuthError(err, hostname);
      setAuthError(diag.message);
      setAuthDiagnostic(diag);
    });

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      void evaluateAdminStatus(currentUser);
    });

    return () => unsub();
  }, [evaluateAdminStatus]);

  const buildGoogleProvider = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return provider;
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthDiagnostic(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, buildGoogleProvider());
    } catch (err) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
      const diag = mapFirebaseAuthError(err, hostname);
      setAuthError(diag.message);
      setAuthDiagnostic(diag);
    } finally {
      setAuthBusy(false);
    }
  };

  const signInWithGoogleRedirect = async () => {
    setAuthError(null);
    setAuthDiagnostic(null);
    setAuthBusy(true);
    try {
      await signInWithRedirect(auth, buildGoogleProvider());
    } catch (err) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
      const diag = mapFirebaseAuthError(err, hostname);
      setAuthError(diag.message);
      setAuthDiagnostic(diag);
      setAuthBusy(false);
    }
  };

  const recheckAdminSession = async () => {
    setAuthBusy(true);
    try {
      await evaluateAdminStatus(auth.currentUser);
    } finally {
      setAuthBusy(false);
    }
  };

  const signOutAdmin = async () => {
    await signOut(auth);
    setIsAdmin(false);
    setAdminRole(null);
    setAdminPermissions([]);
    setAuthError(null);
    setAuthDiagnostic(null);
  };

  const getIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        adminRole,
        adminPermissions,
        authReady,
        authBusy,
        authError,
        authDiagnostic,
        signInWithGoogle,
        signInWithGoogleRedirect,
        recheckAdminSession,
        signOutAdmin,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
