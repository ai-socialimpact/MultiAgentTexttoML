import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export type UserRole = 'pro' | 'basic';

const ROLE_PASSWORDS: Record<UserRole, string> = {
  pro: '123SEARCH456',
  basic: 'Hello',
};

interface AuthContextType {
  user: User | null;
  isAuthReady: boolean;
  userRole: UserRole | null;
  verifyAndSetRole: (role: UserRole, password: string) => boolean;
  clearRole: () => void;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Ensure user document exists
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          let userExists = false;
          try {
            const userSnap = await getDoc(userRef);
            userExists = userSnap.exists();
          } catch (error) {
            handleFirestoreError(error, OperationType.GET, `users/${currentUser.uid}`);
          }

          if (!userExists) {
            try {
              await setDoc(userRef, {
                userId: currentUser.uid,
                email: currentUser.email || '',
                name: currentUser.displayName || ''
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
            }
          }
        } catch (err) {
          console.error('Failed to sync user document:', err);
        }
      } else {
        setUserRole(null);
      }
      setUser(prev => {
        if (prev?.uid !== currentUser?.uid) {
          setUserRole(null);
        }
        return currentUser;
      });
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const verifyAndSetRole = (role: UserRole, password: string): boolean => {
    if (password === ROLE_PASSWORDS[role]) {
      setUserRole(role);
      return true;
    }
    return false;
  };

  const clearRole = () => {
    setUserRole(null);
  };

  const login = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = async () => {
    setUserRole(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthReady, userRole, verifyAndSetRole, clearRole, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
