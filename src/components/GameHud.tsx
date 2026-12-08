import React from 'react';
import {
  Briefcase,
  Compass,
  FolderDown,
  Music,
  Pause,
  Play,
  Shield,
  SkipForward,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  musicTrackTitle: string;
  musicPlaying: boolean;
  plottingFromLabel: string | null;
  onSetSpeed: (speed: number) => void;
  onToggleMute: () => void;
  onNextTrack: () => void;
  onOpenPause: () => void;
  onOpenAdmin: () => void;
  onOpenModal: (tab: 'contracts' | 'economy' | 'saves') => void;
  onFocusCrimea: () => void;
  onFocusAirport: (airportId: number) => void;
  onCancelPlot: () => void;
  getAirportLabel: (id: number) => string;
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  return `${sign}$${Math.round(abs)}`;
}

export function GameHud({
  hud,
  muted,
  musicTrackTitle,
  musicPlaying,
  plottingFromLabel,
  onSetSpeed,
  onToggleMute,
  onNextTrack,
  onOpenPause,
  onOpenAdmin,
  onOpenModal,
  onFocusCrimea,
  onFocusAirport,
  onCancelPlot,
  getAirportLabel,
}: GameHudProps) {
  const net = hud.economy.dailyNetProfit;
  const completedContracts = hud.contracts.filter((c) => c.completed).length;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* Top Bar Clusters */}
      <div className="flex flex-wrap xl:flex-nowrap items-start justify-between gap-2">
        {/* Top-Left Telemetry Cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 sm:gap-3 px-3 py-2 rounded-lg bg-[#0B1523]/92 border border-slate-700/70 shadow-lg">
          <div>
            <div className="text-[10px] text-slate-400 leading-none">Бюджет</div>
            <div className="text-base font-bold text-slate-50 font-mono-tabular leading-tight mt-0.5" data-testid="hud-money">
              {formatMoney(hud.money)}
            </div>
          </div>

          <div className="h-6 w-px bg-slate-700/70" aria-hidden="true" />

          <div>
            <div className="text-[10px] text-slate-400 leading-none">Прибыль / день</div>
            <div
              className={`text-sm font-semibold font-mono-tabular leading-tight mt-0.5 ${
                net >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {net >= 0 ? '+' : ''}
              {formatMoney(net)}
            </div>
          </div>

          <div className="h-6 w-px bg-slate-700/70" aria-hidden="true" />

          <div>
            <div className="text-[10px] text-slate-400 leading-none">Дата</div>
            <div className="text-xs sm:text-sm font-semibold text-slate-100 font-mono-tabular leading-tight mt-0.5 whitespace-nowrap" data-testid="hud-date">
              {hud.dateLabel}
            </div>
          </div>

          <div className="h-6 w-px bg-slate-700/70 hidden lg:block" aria-hidden="true" />

          <div className="hidden lg:block text-xs text-slate-300 font-mono-tabular whitespace-nowrap">
            <span className="text-slate-400">Пасс: </span>
            <span className="font-semibold text-slate-100">{hud.totalPassengersServed.toLocaleString('ru-RU')}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-400">Стран: </span>
            <span className="font-semibold text-sky-300">
              {hud.unlockedCountriesCount}/{hud.totalCountriesCount}
            </span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-400">Бортов: </span>
            <span className="font-semibold text-slate-100">{hud.airplanesCount}</span>
          </div>
        </div>

        {/* Top-Right Speed & Menu Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {/* Simulation Speed Segmented Bar */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1523]/92 border border-slate-700/70 shadow-lg">
            <button
              type="button"
              aria-label="Пауза симуляции"
              onClick={(e) => {
                e.currentTarget.blur();
                onSetSpeed(hud.speed === 0 ? 1 : 0);
              }}
              className={`px-2.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                hud.speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {hud.speed === 0 ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetSpeed(spd);
                }}
                className={`px-2.5 py-1.5 rounded text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                  hud.speed === spd
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {spd}x
              </button>
            ))}
            {hud.speed > 4 && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenAdmin();
                }}
                title="Скорость задана в панели администратора"
                className="px-2.5 py-1.5 rounded text-xs font-mono-tabular font-bold bg-amber-500 text-slate-950 whitespace-nowrap"
              >
                {hud.speed}x
              </button>
            )}
          </div>

          {/* Action Windows & Music Controls */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1523]/92 border border-slate-700/70 shadow-lg">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onFocusCrimea();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-teal-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
              title="Центрировать камеру на независимом Крыме"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Крым</span>
            </button>

            <button
              type="button"
              aria-label={`Контракты (${completedContracts}/${hud.contracts.length})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenModal('contracts');
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Контракты</span>
              <span className="font-mono-tabular">({completedContracts}/{hud.contracts.length})</span>
            </button>

            <button
              type="button"
              aria-label="Экономика"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenModal('economy');
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Экономика</span>
            </button>

            <button
              type="button"
              aria-label="Сохранения"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenModal('saves');
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <FolderDown className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Сейв</span>
            </button>

            <button
              type="button"
              aria-label="Панель администратора"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAdmin();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
              title="Панель администратора"
            >
              <Shield className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden sm:inline">Админ</span>
            </button>

            <div className="h-4 w-px bg-slate-700/70 mx-0.5 hidden xl:block" aria-hidden="true" />

            <div className="hidden xl:flex items-center gap-1 px-1.5 py-1 text-[11px] text-slate-300 max-w-[112px]" title={`Саундтрек: ${musicTrackTitle}`}>
              <Music className={`w-3 h-3 shrink-0 ${!muted && musicPlaying ? 'text-sky-400' : 'text-slate-500'}`} />
              <span className="truncate font-medium" data-testid="music-track-title">
                {muted ? 'Тихо' : musicTrackTitle}
              </span>
            </div>

            <button
              type="button"
              aria-label="Следующий трек"
              title={`Следующий трек (сейчас: ${musicTrackTitle})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onNextTrack();
              }}
              className="p-1.5 rounded text-slate-300 hover:bg-slate-800 hover:text-sky-300 transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="p-1.5 rounded text-slate-300 hover:bg-slate-800 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              aria-label="Меню паузы"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPause();
              }}
              className="px-2.5 py-1.5 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Меню
            </button>
          </div>
        </div>
      </div>

      {/* Active Alerts / Events & Route Plotting Prompt (never obscures center playfield) */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2 max-w-md">
          {plottingFromLabel && (
            <div className="pointer-events-auto flex items-center justify-between gap-4 px-4 py-2.5 rounded-lg bg-[#0D2136]/95 border border-sky-400/70 shadow-lg">
              <div className="text-xs text-slate-100">
                Режим маршрута из <span className="font-bold text-sky-300">{plottingFromLabel}</span> — выберите второй аэропорт на карте.
              </div>
              <button
                type="button"
                onClick={onCancelPlot}
                className="px-2.5 py-1 rounded text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap"
              >
                Отмена
              </button>
            </div>
          )}

          {hud.overloadedAirportIds.length > 0 && (
            <div className="pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-rose-950/95 border border-rose-500/70 text-xs text-rose-100 shadow-lg">
              <span>
                Перегрузка терминала: <strong>{getAirportLabel(hud.overloadedAirportIds[0])}</strong>
                {hud.overloadedAirportIds.length > 1 ? ` (+${hud.overloadedAirportIds.length - 1})` : ''}
              </span>
              <button
                type="button"
                onClick={() => onFocusAirport(hud.overloadedAirportIds[0])}
                className="px-2.5 py-1 rounded bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold whitespace-nowrap"
              >
                Перейти
              </button>
            </div>
          )}

          {hud.activeEvents.map((ev) => (
            <div
              key={ev.uid}
              className="pointer-events-auto px-3.5 py-2 rounded-lg bg-[#1A1A28]/95 border border-amber-500/50 text-xs shadow-lg"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  {ev.titleRu}
                </span>
                <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
                  {Math.ceil(ev.remainingDays)} дн.
                </span>
              </div>
              <p className="text-slate-300 mt-0.5 leading-snug">{ev.descriptionRu}</p>
            </div>
          ))}
        </div>

        {/* Bottom-center subtle feed of recent dispatch message (clear of zoom controls) */}
        {hud.alerts.length > 0 && (
          <div className="pointer-events-none hidden lg:block max-w-md mx-auto text-center text-xs text-slate-400 bg-[#0B1523]/85 px-3.5 py-1.5 rounded border border-slate-800/80">
            {hud.alerts[0].text}
          </div>
        )}
      </div>
    </div>
  );
}
