import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { UZ_REGIONS } from '../shared/constants.ts';

interface UzbekistanMapProps {
  regionCounts: Record<string, number>;
  selectedRegion?: string;
  onSelectRegion: (regionId: string) => void;
}

export const UzbekistanMap: React.FC<UzbekistanMapProps> = ({
  regionCounts,
  selectedRegion,
  onSelectRegion,
}) => {
  const { lang, t } = useApp();
  const [hovered, setHovered] = useState<string | null>(null);

  const activeRegion = UZ_REGIONS.find((r) => r.id === (hovered || selectedRegion));

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#101828]">{t('mktMapToggle')}</h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {activeRegion
              ? `${activeRegion[lang]} · ${regionCounts[activeRegion.id] || 0} ${t('mktFoundCount')}`
              : lang === 'ru'
                ? 'Выберите регион на карте для фильтрации объявлений'
                : lang === 'en'
                  ? 'Select any region on the map to filter listings'
                  : "E'lonlarni hudud bo'yicha saralash uchun viloyatni tanlang"}
          </p>
        </div>
        {selectedRegion && (
          <button
            type="button"
            onClick={() => onSelectRegion('')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            {t('mktResetFilters')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        {/* Stylized Uzbekistan Geographic Map SVG */}
        <div className="lg:col-span-2 bg-[#F5F7FB] rounded-xl border border-slate-200/70 p-4 overflow-hidden">
          <svg
            viewBox="0 0 900 440"
            className="w-full h-auto select-none"
            role="img"
            aria-label="Uzbekistan Regions Map"
          >
            {/* Approximate Uzbekistan Country Silhouette */}
            <path
              d="M 70,120 L 140,70 L 235,85 L 285,155 L 355,140 L 430,155 L 520,175 L 590,150 L 665,160 L 725,180 L 820,205 L 800,255 L 710,260 L 650,245 L 580,265 L 555,345 L 515,400 L 460,375 L 405,330 L 340,295 L 265,245 L 210,205 L 130,195 L 80,175 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Subtle Latitude/Longitude Reference Lines */}
            <line x1="60" y1="220" x2="840" y2="220" stroke="#E2E8F0" strokeDasharray="4 6" strokeWidth="1" />
            <line x1="450" y1="40" x2="450" y2="410" stroke="#E2E8F0" strokeDasharray="4 6" strokeWidth="1" />

            {UZ_REGIONS.map((reg) => {
              const count = regionCounts[reg.id] || 0;
              const isSelected = selectedRegion === reg.id;
              const isHover = hovered === reg.id;
              return (
                <g
                  key={reg.id}
                  transform={`translate(${reg.svgX}, ${reg.svgY})`}
                  onMouseEnter={() => setHovered(reg.id)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectRegion(isSelected ? '' : reg.id)}
                  className="cursor-pointer"
                >
                  <circle
                    r={isSelected || isHover ? 16 : count > 0 ? 12 : 8}
                    fill={isSelected ? '#2563EB' : count > 0 ? '#101828' : '#94A3B8'}
                    opacity={isSelected ? 1 : count > 0 ? 0.9 : 0.5}
                    className="transition-all duration-150"
                  />
                  <circle
                    r={isSelected || isHover ? 22 : 0}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="1.5"
                    opacity="0.35"
                  />
                  <text
                    y="4"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {count}
                  </text>
                  <text
                    y="-18"
                    textAnchor="middle"
                    fill={isSelected || isHover ? '#2563EB' : '#475569'}
                    fontSize="11"
                    fontWeight={isSelected || isHover ? '700' : '500'}
                  >
                    {reg[lang]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Region List Quick Picker */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
          {UZ_REGIONS.map((reg) => {
            const count = regionCounts[reg.id] || 0;
            const active = selectedRegion === reg.id;
            return (
              <button
                key={reg.id}
                type="button"
                onClick={() => onSelectRegion(active ? '' : reg.id)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : 'bg-[#F5F7FB] text-[#101828] hover:bg-slate-200/70'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#2563EB]'}`} />
                  <span className="truncate">{reg[lang]}</span>
                </span>
                <span className={`font-mono tabular-nums ${active ? 'text-white' : 'text-[#64748B]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
