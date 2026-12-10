import React from 'react';
import { Sparkles, MessageSquareHeart, Activity, Globe } from 'lucide-react';
import { SUPPORTED_LOCALES, useI18n, type Locale } from '../i18n';

interface HeaderProps {
  activeTab: 'workspace' | 'visualizer' | 'reports';
  setActiveTab: (tab: 'workspace' | 'visualizer' | 'reports') => void;
  onOpenFeedback: () => void;
  onOpenAudit?: () => void;
  hasResults: boolean;
  onLoadBenchmarkExample?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenFeedback,
  onOpenAudit,
  hasResults,
  onLoadBenchmarkExample,
}) => {
  const { locale, setLocale, t } = useI18n();

  return (
    <header className="no-print bg-slate-900 border-b border-slate-800 text-white relative z-40 sm:sticky sm:top-0 sm:z-40 shadow-md">
      {/* Main Top Bar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('workspace');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5 group"
        >
          <img
            src="/logo.png"
            alt={t('header.logoAlt')}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-contain shrink-0 shadow-xs group-hover:scale-105 transition-transform"
          />
          <span className="group-hover:text-blue-200 transition-colors">
            {t('header.brand')}
          </span>
        </a>

        {/* Zone 2: Navigation Links for Desktop (md and up) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            onClick={() => setActiveTab('workspace')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'workspace' ? 'text-white border-b-2 border-blue-500 pb-0.5' : ''
            }`}
          >
            {t('header.nav.workspace')}
          </button>

          {hasResults && (
            <>
              <button
                onClick={() => setActiveTab('visualizer')}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'visualizer' ? 'text-white border-b-2 border-blue-500 pb-0.5' : ''
                }`}
              >
                {t('header.nav.visualizer')}
              </button>
              <button
                onClick={() => setActiveTab('reports')}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'reports' ? 'text-white border-b-2 border-blue-500 pb-0.5' : ''
                }`}
              >
                {t('header.nav.reports')}
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Actions - Example is shown only before first calculation, plus Resources, Feedback, and Language */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!hasResults && onLoadBenchmarkExample && (
            <button
              onClick={onLoadBenchmarkExample}
              title={t('header.actions.exampleTitle')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-200 bg-blue-950/70 hover:bg-blue-900 border border-blue-700/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>{t('header.actions.example')}</span>
            </button>
          )}

          {onOpenAudit && (
            <button
              type="button"
              onClick={onOpenAudit}
              title={t('header.actions.resourcesTitle')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800/90 hover:bg-slate-700 hover:text-white border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Activity className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">{t('header.actions.resources')}</span>
            </button>
          )}

          <button
            onClick={onOpenFeedback}
            title={t('header.actions.feedbackTitle')}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareHeart className="w-4 h-4 text-slate-950" />
            <span>{t('header.actions.feedback')}</span>
          </button>

          <div className="relative flex items-center shrink-0">
            <Globe className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-2.5" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              aria-label={t('common.language.ariaLabel')}
              title={t('common.language.title')}
              className="pl-7 pr-2 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800/90 hover:bg-slate-700 hover:text-white border border-slate-700 rounded-lg transition-colors cursor-pointer focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              {SUPPORTED_LOCALES.map((option) => (
                <option key={option.code} value={option.code} className="bg-slate-900 text-white">
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <nav className="flex md:hidden items-center gap-2 px-3 py-2 bg-slate-800/80 border-t border-slate-800/80 overflow-x-auto text-xs font-medium text-slate-300">
        <button
          onClick={() => setActiveTab('workspace')}
          className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'workspace'
              ? 'bg-blue-600 text-white font-bold'
              : 'bg-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          {t('header.nav.workspace')}
        </button>

        {hasResults && (
          <>
            <button
              onClick={() => setActiveTab('visualizer')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'visualizer'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {t('header.nav.visualizer')}
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'reports'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {t('header.nav.reports')}
            </button>
          </>
        )}
      </nav>
    </header>
  );
};
