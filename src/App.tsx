// src/App.tsx
import { Suspense, lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next'; 

import './config/i18n'; 
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary'; 
import { useTheme } from './hooks/useTheme';
import { Footer } from './components/Footer';
import { useAuth } from './context/AuthContext';
import { loadChunk } from './utils/loadChunk';

// [MILLORA RISC ZERO]: Importacions dinàmiques (Lazy Loading)
const LandingPage = lazy(() => loadChunk(() => import('./pages/LandingPage')));
const TripPage = lazy(() => loadChunk(() => import('./pages/TripPage')));
const PrivacyPage = lazy(() => loadChunk(() => import('./pages/PrivacyPage')));

// [MILLORA RISC ZERO]: Hem extret LoadingScreen FORA del component App.
// Definir components dins d'altres components és un anti-patró greu a React, 
// ja que provoca que es desmuntin i es tornin a muntar completament (matant animacions)
// a cada re-render del pare.
const LoadingScreen = () => {
  const { t } = useTranslation(); 
  return (
    <div className="flex-grow flex flex-col items-center justify-center">
      <Loader2 className="h-10 w-10 text-indigo-600 dark:text-indigo-400 animate-spin mb-4" />
      <p className="text-slate-400 text-sm font-medium">{t('COMMON.LOADING_SESSION', 'Carregant...')}</p>
    </div>
  );
};

function App() {
  useTheme(); 
  
  const { user, authLoading } = useAuth();
  const isHome = useLocation().pathname === '/';
  
  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-200 ${isHome ? 'bg-clar dark:bg-cacau-dark' : 'bg-slate-50 dark:bg-slate-950'}`}>
      <ErrorBoundary> 
        <div className="flex-grow flex flex-col">
          {authLoading ? (
            <LoadingScreen />
          ) : (
            // [MILLORA RISC ZERO]: Suspense gestiona la càrrega asíncrona dels components
            <Suspense fallback={<LoadingScreen />}>
              <Routes>
                <Route path="/" element={<LandingPage user={user} />} />
                <Route path="/privacitat" element={<PrivacyPage />} />
                <Route 
                  path="/trip/:tripId" 
                  element={
                    <ProtectedRoute user={user}>
                      <TripPage user={user} />
                    </ProtectedRoute>
                  } 
                />
              </Routes>
            </Suspense>
          )}
        </div>
        <Footer />
      </ErrorBoundary>
    </div>
  );
}

export default App;