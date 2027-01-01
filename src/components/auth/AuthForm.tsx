import React, { useState, useEffect } from 'react';
import { 
  Loader2, Mail, Lock, Eye, EyeOff, CheckCircle, AlertCircle, User as UserIcon 
} from 'lucide-react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth, registerWithEmail } from '../../config/firebase';
import { LEGAL } from '../../config/legal';
import { field, focusInside, iconButton } from '../styles';

type AuthMode = 'initial' | 'login-email' | 'signup-email';
type ErrorField = 'none' | 'name' | 'email' | 'password' | 'both';

interface AuthFormProps {
    onClose: () => void;
    initialMode?: AuthMode;
}

export default function AuthForm({ onClose, initialMode = 'initial' }: AuthFormProps) {
  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);
  const [loginLoading, setLoginLoading] = useState(false);
  
  // Camps del formulari
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState(''); 
  
  // Gestió d'errors
  const [authError, setAuthError] = useState('');
  const [errorField, setErrorField] = useState<ErrorField>('none');
  const [isShaking, setIsShaking] = useState(false);

  // Estats per al reset de password
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Netejar errors quan l'usuari escriu. `authError` NO ha de ser dependència:
  // just després de mostrar-se (triggerError) encara no ha canviat cap camp, i
  // si l'afegíem aquí l'efecte es tornaria a disparar a l'instant i s'esborraria
  // l'error tot just acabat de mostrar.
  useEffect(() => {
    if (authError) {
        setAuthError('');
        setErrorField('none');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, email, password, confirmPassword]);

  // Trigger animació shake
  const triggerError = (msg: string, field: ErrorField) => {
    setAuthError(msg);
    setErrorField(field);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
    setLoginLoading(false);
  };

  const handleGoogleLogin = async () => {
    setLoginLoading(true);
    setAuthError('');
    try { 
      await signInWithPopup(auth, new GoogleAuthProvider());
      onClose();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : '';
      if (!auth.currentUser) {
        // No mostrem error si l'usuari tanca el popup voluntàriament
        if (!message.includes('closed-by-user')) {
             triggerError('No s\'ha pogut iniciar amb Google', 'none');
        }
      } else {
        onClose();
      }
    } finally { setLoginLoading(false); }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setAuthError('');
    setResetSent(false);

    try {
      if (authMode === 'signup-email') {
        if (!name.trim()) {
            triggerError("Escriu el teu nom", 'name');
            return;
        }
        if (password !== confirmPassword) {
            triggerError("Les contrasenyes no coincideixen", 'password');
            return;
        }
        await registerWithEmail(email, password, name.trim());
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onClose();
    } catch (err: unknown) {
      // Mapping d'errors de Firebase a camps visuals
      const code = err instanceof FirebaseError ? err.code : '';
      if (code === 'auth/email-already-in-use') triggerError('Aquest correu ja està registrat', 'email');
      else if (code === 'auth/invalid-email') triggerError('Format de correu incorrecte', 'email');
      else if (code === 'auth/user-not-found') triggerError('No existeix cap compte amb aquest correu', 'email');
      else if (code === 'auth/wrong-password') triggerError('Contrasenya incorrecta', 'password');
      else if (code === 'auth/invalid-credential') triggerError('Credencials incorrectes', 'both');
      else if (code === 'auth/weak-password') triggerError('La contrasenya ha de tenir 6 caràcters mínim', 'password');
      else triggerError('Error d\'accés. Revisa les dades.', 'both');
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
        triggerError("Escriu el teu correu al camp de dalt primer.", 'email');
        return;
    }
    
    setResetLoading(true);
    setAuthError('');
    setResetSent(false);

    try {
        await sendPasswordResetEmail(auth, email);
        setResetSent(true);
    } catch (error: unknown) {
        console.error(error);
        const code = error instanceof FirebaseError ? error.code : '';
        if (code === 'auth/user-not-found') {
            triggerError("No hi ha cap compte amb aquest correu.", 'email');
        } else if (code === 'auth/invalid-email') {
            triggerError("El format del correu no és vàlid.", 'email');
        } else {
            triggerError("No s'ha pogut enviar el correu.", 'none');
        }
    } finally {
        setResetLoading(false);
    }
  };

  // Helper per classes d'input
  const getInputClasses = (hasError: boolean) => `
    ${field} !h-14 pl-12 pr-12 ${hasError ? '!border-rose-700 dark:!border-rose-300' : ''}
  `;

  return (
    <div className="space-y-4">
        {/* Estils Inline per l'animació shake (Risc Zero: no toquem CSS global) */}
        <style>{`
          @keyframes shake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-4px); }
            75% { transform: translateX(4px); }
          }
          .animate-shake { animation: shake 0.4s ease-in-out; }
        `}</style>

        {authMode === 'initial' && (
            <>
                <button onClick={handleGoogleLogin} disabled={loginLoading} className={`w-full h-14 flex items-center justify-center gap-3 rounded-full font-bold bg-cacau text-clar hover:bg-cacau-dark dark:bg-clar dark:text-cacau dark:hover:bg-white transition-colors ${focusInside}`}>
                    {loginLoading ? <Loader2 className="animate-spin" /> : <><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="" aria-hidden="true" /> Continuar amb Google</>}
                </button>
                <button onClick={() => setAuthMode('login-email')} className={`w-full h-14 flex items-center justify-center gap-3 rounded-full font-bold border-2 border-cacau dark:border-clar hover:bg-cacau hover:text-clar dark:hover:bg-clar dark:hover:text-cacau transition-colors ${focusInside}`}>
                    <Mail size={20} aria-hidden="true"/> Correu electrònic
                </button>
            </>
        )}

        {(authMode === 'login-email' || authMode === 'signup-email') && (
            <form onSubmit={handleEmailAuth} className={`flex flex-col gap-4 animate-fade-in ${isShaking ? 'animate-shake' : ''}`}>
                
                {/* Missatges d'Error Genèrics (Feedback visual superior) */}
                {authError && (
                    <div role="alert" className="flex items-start gap-2 font-bold text-rose-700 dark:text-rose-300">
                        <AlertCircle className="shrink-0 mt-0.5" size={20} />
                        <span>{authError}</span>
                    </div>
                )}

                {/* Missatge d'Èxit Reset Password */}
                {resetSent && (
                    <div role="status" className="flex items-start gap-2 font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle size={20} className="shrink-0 mt-0.5" />
                        <span>Revisa el teu correu per canviar la contrasenya.</span>
                    </div>
                )}

                <div className="space-y-3">
                    {/* NOM (només en registrar-se) */}
                    {authMode === 'signup-email' && (
                        <div className="relative group animate-fade-in">
                            <label htmlFor="auth-name" className="sr-only">El teu nom</label>
                            <div className={`absolute left-4 top-[1.125rem] pointer-events-none ${errorField === 'name' ? 'text-rose-700 dark:text-rose-300' : ''}`}>
                                <UserIcon size={20} aria-hidden="true"/>
                            </div>
                            <input 
                                id="auth-name"
                                name="name"
                                type="text" 
                                autoComplete="name"
                                placeholder="El teu nom" 
                                className={getInputClasses(errorField === 'name')}
                                value={name} 
                                onChange={e => setName(e.target.value)} 
                                required
                                maxLength={30}
                                aria-invalid={errorField === 'name'}
                                aria-describedby="auth-name-hint"
                            />
                            <p id="auth-name-hint" className="text-sm text-content-muted mt-1.5 pl-4">És el que veuran els altres als grups.</p>
                        </div>
                    )}

                    {/* EMAIL */}
                    <div className="relative group">
                        <label htmlFor="auth-email" className="sr-only">Correu electrònic</label>
                        <div className={`absolute left-4 top-[1.125rem] pointer-events-none ${errorField === 'email' || errorField === 'both' ? 'text-rose-700 dark:text-rose-300' : ''}`}>
                            <Mail size={20} aria-hidden="true"/>
                        </div>
                        <input 
                            id="auth-email"
                            name="email"
                            autoFocus 
                            type="email" 
                            autoComplete="username email"
                            placeholder="nom@exemple.com" 
                            className={getInputClasses(errorField === 'email' || errorField === 'both')}
                            value={email} 
                            onChange={e => setEmail(e.target.value)} 
                            required
                            aria-invalid={errorField === 'email' || errorField === 'both'}
                        />
                        {/* Icona d'alerta interna per A11y */}
                        {(errorField === 'email' || errorField === 'both') && (
                            <div className="absolute right-4 top-[1.125rem] text-rose-700 dark:text-rose-300 pointer-events-none">
                                <AlertCircle size={20} />
                            </div>
                        )}
                    </div>
                    
                    {/* PASSWORD */}
                    <div className="relative group">
                        <label htmlFor="auth-password" className="sr-only">Contrasenya</label>
                        <div className={`absolute left-4 top-[1.125rem] pointer-events-none ${errorField === 'password' || errorField === 'both' ? 'text-rose-700 dark:text-rose-300' : ''}`}>
                            <Lock size={20} aria-hidden="true"/>
                        </div>
                        <input 
                            id="auth-password"
                            name="password"
                            type={showPassword ? "text" : "password"} 
                            autoComplete={authMode === 'login-email' ? "current-password" : "new-password"}
                            placeholder="••••••••" 
                            className={getInputClasses(errorField === 'password' || errorField === 'both')}
                            value={password} 
                            onChange={e => setPassword(e.target.value)} 
                            required 
                            minLength={6}
                            aria-invalid={errorField === 'password' || errorField === 'both'}
                        />
                        <button 
                            type="button" 
                            onClick={() => setShowPassword(!showPassword)} 
                            className={`absolute right-1.5 top-1.5 ${iconButton}`}
                            aria-label={showPassword ? "Ocultar contrasenya" : "Mostrar contrasenya"}
                        >
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>

                    {authMode === 'signup-email' && (
                        <div className="relative group animate-fade-in">
                            <label htmlFor="auth-confirm-password" className="sr-only">Confirmar contrasenya</label>
                            <div className={`absolute left-4 top-[1.125rem] pointer-events-none ${errorField === 'password' ? 'text-rose-700 dark:text-rose-300' : ''}`}>
                                <Lock size={20} aria-hidden="true"/>
                            </div>
                            <input 
                                id="auth-confirm-password"
                                name="confirmPassword"
                                type={showConfirmPassword ? "text" : "password"} 
                                autoComplete="new-password"
                                placeholder="Confirmar contrasenya" 
                                className={getInputClasses(errorField === 'password')}
                                value={confirmPassword} 
                                onChange={e => setConfirmPassword(e.target.value)} 
                                required 
                                minLength={6}
                                aria-invalid={errorField === 'password'}
                            />
                            <button 
                                type="button" 
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)} 
                                className={`absolute right-1.5 top-1.5 ${iconButton}`}
                                aria-label={showConfirmPassword ? "Ocultar confirmació" : "Mostrar confirmació"}
                            >
                                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                        </div>
                    )}

                    {/* Botó He oblidat la contrasenya */}
                    {authMode === 'login-email' && (
                        <div className="flex justify-end">
                            <button 
                                type="button" 
                                onClick={handleResetPassword} 
                                disabled={resetLoading || resetSent}
                                className={`h-11 px-2 -my-1 rounded-lg text-sm font-bold underline underline-offset-4 decoration-2 decoration-cacau/30 dark:decoration-clar/30 hover:decoration-current disabled:opacity-50 flex items-center gap-1 ${focusInside}`}
                            >
                                {resetLoading && <Loader2 size={12} className="animate-spin" />}
                                {resetSent ? "Correu enviat!" : "He oblidat la contrasenya"}
                            </button>
                        </div>
                    )}
                </div>
                
                <button disabled={loginLoading} className={`w-full h-14 flex items-center justify-center rounded-full font-bold text-lg bg-cacau text-clar hover:bg-cacau-dark dark:bg-clar dark:text-cacau dark:hover:bg-white disabled:opacity-70 disabled:cursor-not-allowed transition-colors ${focusInside}`}>
                    {loginLoading ? <Loader2 className="animate-spin" /> : (authMode === 'login-email' ? 'Entrar' : 'Registrar-me')}
                </button>
                
                <div className="flex flex-col items-center">
                    <button type="button" onClick={() => { setAuthMode(authMode === 'login-email' ? 'signup-email' : 'login-email'); setAuthError(''); setResetSent(false); }} className={`h-11 px-3 rounded-lg font-bold underline underline-offset-4 decoration-2 decoration-primary dark:decoration-clar/50 hover:decoration-current ${focusInside}`}>
                        {authMode === 'login-email' ? "No tens compte? Registra't" : "Ja tens compte? Entra"}
                    </button>
                    <button type="button" onClick={() => setAuthMode('initial')} className={`h-11 px-3 rounded-lg text-sm font-bold text-content-muted hover:text-content-body ${focusInside}`}>Tornar</button>
                </div>
            </form>
        )}

        {/* En una pestanya nova: si no, es perdria el que s'ha escrit i el codi d'invitació */}
        <p className="text-sm text-content-muted text-center leading-relaxed pt-1">
            En continuar, confirmes que tens 14 anys o més. {LEGAL.CONTROLLER_NAME}, responsable de l'app, només fa servir
            les teves dades perquè funcioni. Més informació i els teus drets, a la{' '}
            <a href="/privacitat" target="_blank" rel="noopener" className="font-bold underline hover:text-content-body">política de privacitat</a>.
        </p>
    </div>
  );
}