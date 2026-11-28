import React from 'react';
import { useApp } from '../context/AppContext.tsx';
import type { PriceComparisonStats } from '../shared/types.ts';

interface PriceComparisonChartProps {
  stats: PriceComparisonStats;
  currentPriceUsd?: number;
}

export const PriceComparisonChart: React.FC<PriceComparisonChartProps> = ({ stats, currentPriceUsd }) => {
  const { t, navigate } = useApp();

  const maxVal = Math.max(stats.maxPrice, currentPriceUsd || 0, 1);
  const minVal = Math.min(stats.minPrice, currentPriceUsd || stats.minPrice);
  const span = Math.max(1, maxVal - minVal);

  const avgPercent = Math.min(96, Math.max(4, ((stats.avgPrice - minVal) / span) * 100));
  const currentPercent =
    currentPriceUsd !== undefined
      ? Math.min(96, Math.max(4, ((currentPriceUsd - minVal) / span) * 100))
      : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
        <div>
          <h3 className="font-display text-lg font-bold text-[#101828]">{t('aiPriceCompTitle')}</h3>
          <p className="text-sm text-[#64748B] mt-0.5">{stats.aiPriceNote}</p>
        </div>
        <div className="text-xs font-mono text-[#64748B] tabular-nums">
          n = {stats.sampleSize}
        </div>
      </div>

      {/* 4 Key Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-6 border-b border-slate-100">
        <div>
          <div className="text-xs text-[#64748B]">{t('priceMin')}</div>
          <div className="mt-1 font-display text-xl font-bold text-emerald-600 tabular-nums">
            ${stats.minPrice.toLocaleString('en-US')}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">{t('priceAvg')}</div>
          <div className="mt-1 font-display text-xl font-bold text-[#101828] tabular-nums">
            ${stats.avgPrice.toLocaleString('en-US')}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">{t('priceMax')}</div>
          <div className="mt-1 font-display text-xl font-bold text-[#64748B] tabular-nums">
            ${stats.maxPrice.toLocaleString('en-US')}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">{t('priceAiEstimate')}</div>
          <div className="mt-1 font-display text-xl font-bold text-[#2563EB] tabular-nums">
            ${stats.aiEstimatedPrice.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      {/* Range Distribution Bar */}
      <div className="mt-6">
        <div className="relative h-3 bg-[#F5F7FB] rounded-full overflow-visible border border-slate-200/70">
          <div
            className="absolute inset-y-0 left-0 right-0 rounded-full bg-gradient-to-r from-emerald-400/50 via-[#2563EB]/40 to-slate-400/50"
          />
          {/* Average Marker */}
          <div
            style={{ left: `${avgPercent}%` }}
            className="absolute -top-1.5 w-0.5 h-6 bg-[#101828]"
            title={`${t('priceAvg')}: $${stats.avgPrice.toLocaleString('en-US')}`}
          />
          {/* Current Car Marker */}
          {currentPercent !== null && (
            <div
              style={{ left: `${currentPercent}%` }}
              className="absolute -top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#2563EB] border-2 border-white shadow-sm"
              title={`$${currentPriceUsd?.toLocaleString('en-US')}`}
            />
          )}
        </div>
        <div className="flex justify-between text-xs font-mono text-[#64748B] mt-2 tabular-nums">
          <span>${minVal.toLocaleString('en-US')}</span>
          <span>${maxVal.toLocaleString('en-US')}</span>
        </div>
      </div>

      {/* Comparable Offers Bar Chart */}
      {stats.comparableCars.length > 0 && (
        <div className="mt-6 space-y-2.5">
          {stats.comparableCars.slice(0, 5).map((item) => {
            const widthPct = Math.max(18, Math.round((item.priceUsd / maxVal) * 100));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate('car-detail', { carId: item.id })}
                className="w-full text-left group flex items-center gap-3 py-1 cursor-pointer"
              >
                <span className="w-36 sm:w-44 truncate text-xs font-medium text-[#101828] group-hover:text-[#2563EB] transition-colors">
                  {item.year} {item.brand} {item.model}
                </span>
                <div className="flex-1 h-2 bg-[#F5F7FB] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className="h-full bg-[#2563EB]/80 group-hover:bg-[#2563EB] rounded-full transition-all"
                  />
                </div>
                <span className="w-20 text-right text-xs font-mono font-semibold text-[#101828] tabular-nums">
                  ${item.priceUsd.toLocaleString('en-US')}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
