import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebaseConfig';
import { testConnection } from './firestore';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  firestoreConnected: boolean;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  firestoreConnected: true,
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);

  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  return (
    <FirebaseContext.Provider value={{ user, authReady, firestoreConnected }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth() {
  return useContext(FirebaseContext);
}
