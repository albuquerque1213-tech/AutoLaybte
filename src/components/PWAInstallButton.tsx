import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const buttonClasses =
    variant === 'card'
      ? 'inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:hidden'
      : 'inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:hidden';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Instalar aplicativo no celular"
        className={buttonClasses}
      >
        <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span>{variant === 'card' ? 'Instalar AutoLaByte no celular' : 'Instalar'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        aria-label="Como instalar no iPhone ou iPad"
        className={buttonClasses}
      >
        <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span>{variant === 'card' ? 'Adicionar à Tela de Início (iPhone)' : 'Instalar'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:hidden"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl border-t border-slate-200 bg-white px-6 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-xl"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden="true" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="ios-install-title"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Instalar no iPhone / iPad
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Use o AutoLaByte em tela cheia como aplicativo na sua tela inicial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fechar instruções de instalação"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-semibold text-slate-400">01.</span>
                <span>
                  Toque no botão{' '}
                  <strong className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    Compartilhar <Share className="inline h-3.5 w-3.5" aria-hidden="true" />
                  </strong>{' '}
                  na barra do Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-semibold text-slate-400">02.</span>
                <span>
                  Role as opções para baixo e toque em{' '}
                  <strong className="font-semibold text-slate-900">
                    Adicionar à Tela de Início
                  </strong>
                  .
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 min-h-[44px] w-full cursor-pointer rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
