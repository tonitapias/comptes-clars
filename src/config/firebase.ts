// src/config/firebase.ts
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { 
  getAuth, 
  setPersistence, 
  browserLocalPersistence, 
  GoogleAuthProvider, 
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  User
} from "firebase/auth";
import { 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const app = initializeApp(firebaseConfig);

// ============================================================================
// [RISC ZERO]: FIREBASE APP CHECK
// ============================================================================
try {
  if (typeof window !== "undefined" && import.meta.env.VITE_RECAPTCHA_SITE_KEY) {
    if (import.meta.env.PROD) {
      // Ha de coincidir amb el proveïdor registrat a Firebase Console > App Check, que
      // és reCAPTCHA Enterprise (ara «Fraud Defense»), amb una clau del projecte de
      // Google Cloud. Amb ReCaptchaV3Provider respon 400 «App not registered».
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_SITE_KEY),
        isTokenAutoRefreshEnabled: true
      });
      console.log("🛡️ App Check inicialitzat (Mode Producció).");
    } else {
      console.log("🛠️ App Check en pausa (Mode Local) per evitar bloquejos de reCAPTCHA.");
    }
  }
} catch (error) {
  console.warn("⚠️ No s'ha pogut inicialitzar App Check:", error);
}

// --- AUTENTICACIÓ ---
export const auth = getAuth(app);

setPersistence(auth, browserLocalPersistence)
  .then(() => {
     console.log("✅ Sessió configurada: LOCAL");
  })
  .catch((error) => {
     console.error("❌ Error persistència Auth:", error);
  });

// --- FUNCIONS D'AUTENTICACIÓ EXPORTADES ---
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' }); 

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("[Auth] Error en login de Google:", error);
    throw error;
  }
};

// Firebase avisa que hi ha sessió abans que el compte nou tingui nom. L'AuthContext
// espera que acabi el registre: si no, qui arriba amb una invitació entraria al grup
// sense el nom que acaba d'escriure.
let pendingRegistration: Promise<unknown> = Promise.resolve();
export const waitForRegistration = () => pendingRegistration;

export const registerWithEmail = (email: string, pass: string, name: string): Promise<User> => {
  const registration = (async () => {
    const { user } = await createUserWithEmailAndPassword(auth, email, pass);
    // El compte ja existeix: si només falla el nom, no s'ha de donar el registre per fallit.
    await updateProfile(user, { displayName: name }).catch(error => {
      console.error("[Auth] No s'ha pogut desar el nom:", error);
    });
    return user;
  })();
  pendingRegistration = registration.catch(() => undefined);
  return registration;
};

export const loginWithEmail = async (email: string, pass: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass);
    return result.user;
  } catch (error) {
    console.error("[Auth] Error en login d'email:", error);
    throw error;
  }
};

// --- FIRESTORE ---
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager() 
  }),
  // [MILLORA FASE 2]: Firestore ignora automàticament els "undefined" a nivell natiu.
  // Ens permet eliminar per complet les desastroses funcions JSON.parse(JSON.stringify())
  ignoreUndefinedProperties: true 
});

export const appId = "comptes-clars-v1";