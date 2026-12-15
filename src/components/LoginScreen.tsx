import { useState } from 'react';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  signingIn: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
}

interface AccessRestrictedScreenProps {
  email: string;
  isInactive: boolean;
  onSignOut: () => void;
}

function GoogleMark() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.9H12Z"
      />
      <path
        fill="#34A853"
        d="M3.2 7.3l3.2 2.3C7.3 7.4 9.5 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 8.1 2 4.8 4.2 3.2 7.3Z"
      />
      <path
        fill="#FBBC05"
        d="M12 22c2.5 0 4.7-.8 6.3-2.3l-3-2.4c-.8.6-1.9 1-3.3 1-3.8 0-5.1-2.5-5.4-3.7l-3.2 2.5C5 19.9 8.2 22 12 22Z"
      />
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.2-.2-1.9H12v3.9h5.4c-.3 1.3-1.1 2.4-2.1 3.1l3 2.4c1.8-1.6 3.3-4.1 3.3-7.5Z"
      />
    </svg>
  );
}

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Placa e Tabela FIPE integradas',
    description:
      'Preenchimento automático de marca, modelo, ano e referência FIPE na entrada do veículo.',
  },
  {
    index: '02.',
    title: 'Custo real e margem garantida',
    description:
      'Aquisição e despesas de preparação somadas em tempo real para definir piso e preço ideal.',
  },
  {
    index: '03.',
    title: 'Visão executiva e ranking',
    description:
      'Capital imobilizado, giro por dias no pátio e desempenho líquido por vendedor.',
  },
];

export function LoginScreen({
  signingIn,
  authError,
  onGoogleSignIn,
}: LoginScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Quiet Apple-style Header */}
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4 px-4 py-4 sm:gap-8 sm:px-10 sm:py-6">
        <BrandLogo size="md" />
        <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
          Gestão Automotiva
        </span>
      </header>

      {/* Structured 12-Column Split */}
      <main className="mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 items-stretch gap-6 px-4 pb-8 sm:gap-8 sm:px-10 sm:pb-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Editorial Hierarchy + Auth Surface */}
        <div className="flex flex-col justify-between py-2 lg:col-span-6 lg:py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              AutoLaByte · Sistema de Concessionária
            </p>
            <h1 className="mt-3 font-display text-[clamp(2rem,3.5vw,3.125rem)] leading-[1.08] font-bold tracking-[-0.03em] text-[#1D1D1F] [text-wrap:balance]">
              Precisão de ponta a ponta para o seu pátio.
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-600">
              Consulte veículos pela placa com Tabela FIPE automática, acompanhe
              custos de preparação e tome decisões rápidas com clareza financeira.
            </p>

            {/* Clean Hairline Index */}
            <dl className="mt-8 divide-y divide-slate-200/90 border-y border-slate-200/90">
              {CAPABILITIES.map((item) => (
                <div
                  key={item.index}
                  className="grid grid-cols-[2.25rem_1fr] gap-3 py-3.5"
                >
                  <dt className="pt-0.5 font-mono text-xs font-semibold text-slate-400 tabular-nums">
                    {item.index}
                  </dt>
                  <dd>
                    <span className="block text-sm font-semibold text-[#1D1D1F]">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Primary Auth Action Card (Single-Elevation) */}
          <section
            aria-label="Autenticação da equipe"
            className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold tracking-tight text-[#1D1D1F]">
                Entrar no painel
              </h2>
              <span className="text-xs text-slate-400">
                Acesso exclusivo Google
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Utilize sua conta Google previamente cadastrada e ativa para acessar
              o estoque, custos e indicadores.
            </p>

            {authError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {authError}
              </p>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={onGoogleSignIn}
              className="mt-5 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#1D1D1F] px-5 py-3 text-sm font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                  <GoogleMark />
                </span>
              )}
              <span>{signingIn ? 'Conectando...' : 'Entrar com o Google'}</span>
            </button>

            <div className="mt-2.5 empty:hidden sm:hidden">
              <PWAInstallButton variant="card" />
            </div>
          </section>
        </div>

        {/* Right Column: Architectural Automotive Showroom Frame */}
        <div className="lg:col-span-6">
          <div className="relative h-[220px] overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-200 via-slate-100 to-slate-300 sm:h-[400px] lg:h-full lg:min-h-[580px]">
            {!imgFailed && (
              <img
                src="/src/assets/images/hero_autolabyte_showroom_1797265381239.jpg"
                alt="Showroom automotivo minimalista com sedã prata sob iluminação natural"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6 sm:p-8">
              <p className="text-xs font-medium text-white/75">
                AutoLaByte Workspace
              </p>
              <p className="mt-1 max-w-md font-display text-lg leading-snug font-semibold text-white [text-wrap:balance] sm:text-xl">
                Estoque, FIPE, preparação e vendas em uma única interface.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-6 py-5 text-xs text-slate-500 sm:px-10">
        <span>AutoLaByte · Gestão de Estoque e Precificação Automotiva</span>
        <span>Autenticação protegida via Google OAuth</span>
      </footer>
    </div>
  );
}

export function AccessRestrictedScreen({
  email,
  isInactive,
  onSignOut,
}: AccessRestrictedScreenProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-8 px-6 py-6 sm:px-10">
        <BrandLogo size="md" />
        <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
          Controle de Acesso
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-center justify-center px-6 pb-12 sm:px-10">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-xl font-bold tracking-tight text-[#1D1D1F] [text-wrap:balance]">
            Acesso Restrito / Aguardando Liberação
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            {isInactive
              ? 'O acesso da sua conta Google está temporariamente inativo no sistema.'
              : 'Esta conta Google ainda não possui permissão cadastrada para acessar o AutoLaByte.'}
          </p>

          {email && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F5F5F7] px-4 py-3 font-mono text-xs text-slate-700">
              {email}
            </div>
          )}

          <p className="mt-4 text-xs text-slate-500">
            Solicite a liberação do seu e-mail ao Administrador Master.
          </p>

          <button
            type="button"
            onClick={onSignOut}
            className="mt-6 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium whitespace-nowrap text-[#1D1D1F] transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sair da conta</span>
          </button>
        </div>
      </main>
    </div>
  );
}
