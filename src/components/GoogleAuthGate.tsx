import React from 'react';
import { Cloud, Loader2, ShieldCheck } from 'lucide-react';

interface GoogleAuthGateProps {
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
}

export function GoogleAuthGate({ authReady, signingIn, authError, onSignIn }: GoogleAuthGateProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-6">
      {/* Subtle scrim so the live 2013 animated map stays visible behind the gate */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(9, 19, 32, 0.72) 0%, rgba(9, 19, 32, 0.92) 75%)',
        }}
      />

      <div
        role="region"
        aria-label="Авторизация Google Account"
        className="relative z-10 w-full max-w-md rounded-xl bg-[#0B1523]/95 border border-slate-700/80 p-7 shadow-2xl space-y-6"
      >
        <div className="flex items-center gap-3.5">
          <svg
            viewBox="0 0 48 48"
            className="w-11 h-11 shrink-0 text-sky-400"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.4" />
            <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.45" />
            <path
              d="M36 24L22 15L24.5 22H14L11.5 19H9.5L11.2 24L9.5 29H11.5L14 26H24.5L22 33L36 24Z"
              fill="currentColor"
            />
          </svg>
          <div>
            <div className="text-xs text-slate-400 tracking-wide">Июнь 2013 · Независимый Крым</div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-50 leading-tight">
              Global Air Dispatch
            </h1>
          </div>
        </div>

        {!authReady ? (
          <div className="py-6 flex items-center justify-center gap-3 text-sm text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
            <span>Проверка сессии Google...</span>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">Требуется вход через Google Account</h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Для запуска стратегии и сохранения прогресса вашей авиакомпании в облаке войдите в свой аккаунт Google.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#111F33] border border-slate-800 text-slate-300">
                <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Облачные сейвы</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#111F33] border border-slate-800 text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Синхронизация</span>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-950/90 border border-rose-500/60 text-xs text-rose-200 leading-relaxed"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-3 py-3 px-5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-bold text-sm transition-colors shadow-lg"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.17 7.19 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.02 5.18l4.01-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.29 0 12 0 7.19 0 3.03 2.83 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.13 6.97-5.13z"
                  />
                </svg>
              )}
              <span>{signingIn ? 'Выполняется вход...' : 'Войти через Google'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
