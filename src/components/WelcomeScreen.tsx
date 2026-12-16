import { useState } from 'react';
import { ArrowUpRight, BookOpen, RefreshCw, SpellCheck } from 'lucide-react';
import {
  KECAP_HARIAN_LIST,
  getDailyKecapIndex,
  getNextRandomKecapIndex,
} from '../data/kecapPoeIeu';
import { STARTER_PROMPTS, WELCOME_GREETING } from '../data/personas';
import type { BasaStyle, StarterPrompt } from '../types/chat';
import { toAksaraSunda } from '../utils/aksaraSunda';
import { BrandEmblem } from './BrandEmblem';

interface WelcomeScreenProps {
  basaStyle: BasaStyle;
  onSelectStarter: (starter: StarterPrompt) => void;
  onActivateCekBasa: () => void;
}

export function WelcomeScreen({
  basaStyle,
  onSelectStarter,
  onActivateCekBasa,
}: WelcomeScreenProps) {
  const [kecapIndex, setKecapIndex] = useState<number>(() => getDailyKecapIndex());
  const currentKecap = KECAP_HARIAN_LIST[kecapIndex] ?? KECAP_HARIAN_LIST[0];
  const kecapAksara = toAksaraSunda(currentKecap.kecap);

  const handleShuffleKecap = () => {
    setKecapIndex((prev) => getNextRandomKecapIndex(prev));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-7 pb-12 sm:py-10">
      <div className="max-w-2xl mx-auto">
        {/* Editorial Welcome Header */}
        <div className="flex flex-col items-start gap-4 mb-6 sm:mb-7">
          <BrandEmblem size="lg" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
              Wilujeng sumping di Baraya
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              {WELCOME_GREETING}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onActivateCekBasa}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-teal-600/40 dark:border-teal-500/40 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/70 dark:hover:bg-teal-950/70 text-xs font-medium text-teal-800 dark:text-teal-200 transition-colors cursor-pointer"
              >
                <SpellCheck className="w-4 h-4 shrink-0" />
                <span>Cobian Mode Cek Basa Sunda</span>
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Gaya basa ayeuna:{' '}
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  {basaStyle === 'lemes' ? 'Basa Lemes (Halus & Sopan)' : 'Basa Loma (Santai & Akrab)'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Kartu Ringkas: Kecap Poé Ieu */}
        <section
          aria-labelledby="kecap-poe-ieu-heading"
          className="mb-7 sm:mb-8 rounded-2xl border border-teal-200/80 dark:border-teal-900/60 bg-teal-50/45 dark:bg-teal-950/25 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-teal-200/60 dark:border-teal-900/50">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <h2
                id="kecap-poe-ieu-heading"
                className="text-xs font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-300"
              >
                Kecap Poé Ieu
              </h2>
              <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 border border-teal-200/70 dark:border-teal-800/70 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {currentKecap.undakUsuk}
              </span>
            </div>

            <button
              type="button"
              onClick={handleShuffleKecap}
              aria-label="Témbongkeun kecap Sunda séjénna"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Kecap Séjénna</span>
            </button>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  {currentKecap.kecap}
                </span>
                <span className="font-sundanese text-base sm:text-lg text-teal-800 dark:text-teal-300">
                  {kecapAksara}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Cara maca: </span>
              <span>{currentKecap.caraBaca}</span>
            </div>

            <div className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Harti: </span>
              <span>{currentKecap.arti}</span>
            </div>

            <div className="pt-1.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 italic leading-relaxed">
              <span className="not-italic font-semibold text-slate-700 dark:text-slate-200">
                Conto:{' '}
              </span>
              &ldquo;{currentKecap.contohKalimah}&rdquo;
            </div>
          </div>
        </section>

        {/* Quick Starter Prompts */}
        <section aria-labelledby="starter-heading">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between gap-1 sm:gap-4 mb-3.5">
            <h2
              id="starter-heading"
              className="text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Conto Patarosan Gancang
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              Klik pikeun langsung ngobrol
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STARTER_PROMPTS.map((starter) => (
              <button
                key={starter.id}
                type="button"
                onClick={() => onSelectStarter(starter)}
                className="group text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/60 dark:hover:border-teal-500/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    {starter.category}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors shrink-0" />
                </div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {starter.title}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {starter.prompt}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
