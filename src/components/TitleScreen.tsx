import React, { useRef } from 'react';
import { Cloud, LogOut } from 'lucide-react';
import type { CloudSaveSummary } from '../firebase/cloudSaves';
import type { ScenarioId } from '../game/types';
import { formatMoney } from './GameHud';

interface TitleScreenProps {
  selectedScenario: ScenarioId;
  userDisplayName: string;
  userEmail: string;
  cloudSaves: CloudSaveSummary[];
  cloudBusy: boolean;
  onSelectScenario: (id: ScenarioId) => void;
  onStartGame: () => void;
  onLoadCloudSave: (slotId: string) => void;
  onImportBinaryFile: (file: File) => void;
  onSignOut: () => void;
}

const SCENARIOS: { id: ScenarioId; title: string; summary: string; meta: string }[] = [
  {
    id: 'standard_2013',
    title: 'Мир 2013',
    summary: 'Старт с Крымом, Украиной, Германией и Турцией. Сбалансированная экономика и случайные события.',
    meta: 'Капитал $140M · Контроль перегрузки',
  },
  {
    id: 'crimea_hub',
    title: 'Крымский хаб',
    summary: 'Независимый Крым (SIP, UKS, KHC) в центре Черноморского транзита между Европой и Востоком.',
    meta: 'Капитал $125M · Особые контракты',
  },
  {
    id: 'sandbox',
    title: 'Песочница',
    summary: 'Крупный стартовый бюджет и 9 открытых стран без поражения от переполнения терминалов.',
    meta: 'Капитал $1.5B · Свободная сеть',
  },
];

export function TitleScreen({
  selectedScenario,
  userDisplayName,
  userEmail,
  cloudSaves,
  cloudBusy,
  onSelectScenario,
  onStartGame,
  onLoadCloudSave,
  onImportBinaryFile,
  onSignOut,
}: TitleScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const latestCloudSave = cloudSaves[0] ?? null;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Subtle directional scrim on left side so title typography reads effortlessly over the live map */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(9, 19, 32, 0.94) 0%, rgba(9, 19, 32, 0.78) 44%, rgba(9, 19, 32, 0.18) 100%)',
        }}
      />

      {/* Top-Right Signed-in Google Account Bar */}
      <div className="relative z-10 flex justify-end pointer-events-auto">
        <div className="flex items-center gap-3 px-3.5 py-2 rounded-lg bg-[#0B1523]/92 border border-slate-700/80 shadow-lg">
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-100 leading-tight">{userDisplayName}</div>
            <div className="text-[11px] text-slate-400 leading-tight">{userEmail}</div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Выйти из Google аккаунта"
            title="Выйти из Google аккаунта"
            className="p-1.5 rounded text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="relative z-10 max-w-xl my-auto pointer-events-auto">
        {/* Custom SVG Aviation Emblem Lockup */}
        <div className="flex items-center gap-3.5 mb-5">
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
            <div className="text-xs text-slate-400 tracking-wide">
              Июнь 2013 · Независимый Крым · Транспортная стратегия
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-50 leading-tight">
              Global Air Dispatch
            </h1>
          </div>
        </div>

        <p className="text-sm md:text-base text-slate-300 leading-relaxed mb-6 max-w-lg">
          Управляйте глобальной сетью авиаперевозок: прокладывайте транзитные маршруты, модернизируйте борта и
          терминалы, реагируйте на закрытие неба и открывайте страны мира.
        </p>

        {/* Scenario Selector */}
        <div className="space-y-2.5 mb-6" role="radiogroup" aria-label="Выбор сценария">
          {SCENARIOS.map((sc) => {
            const active = selectedScenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectScenario(sc.id)}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                  active
                    ? 'bg-sky-950/75 border-sky-400 text-slate-50'
                    : 'bg-[#0F1B2D]/85 border-slate-700/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-sm md:text-base">{sc.title}</span>
                  <span className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap">{sc.meta}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-snug">{sc.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Primary Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartGame}
            className="px-6 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            Начать игру
          </button>

          {latestCloudSave && (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => onLoadCloudSave(latestCloudSave.slotId)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#132238] hover:bg-[#1A2E4B] disabled:opacity-50 border border-sky-500/50 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Cloud className="w-4 h-4 text-sky-400" />
              <span>
                Продолжить из облака ({latestCloudSave.dateLabel} · {formatMoney(latestCloudSave.money)})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-3 rounded-lg bg-transparent hover:bg-slate-800/70 border border-slate-700 text-slate-200 font-medium text-sm transition-colors whitespace-nowrap"
          >
            Импорт .gat2013
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gat2013"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBinaryFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Single flat bottom control hint */}
      <div className="relative z-10 text-xs text-slate-400 pointer-events-none">
        Перетаскивание или WASD: обзор карты · Колёсико: масштаб · Enter: старт · Esc: пауза
      </div>
    </div>
  );
}
