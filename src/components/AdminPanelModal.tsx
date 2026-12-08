import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Coins, Globe2, Gauge, Lock, ShieldCheck, TrendingUp, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { formatMoney } from './GameHud';

export interface AdminCountryItem {
  numericId: number;
  nameRu: string;
  iso3: string;
  continent: string;
  isUnlocked: boolean;
}

interface AdminPanelModalProps {
  isOpen: boolean;
  isUnlocked: boolean;
  hud: HudSnapshot;
  countries: AdminCountryItem[];
  onUnlockWithCode: (code: string) => boolean;
  onClose: () => void;
  onSetMoney: (amount: number) => void;
  onSetDailyProfit: (targetProfit: number) => void;
  onResetDailyProfit: () => void;
  onSetSpeed: (speed: number) => void;
  onUnlockCountry: (countryId: number) => void;
}

export function AdminPanelModal({
  isOpen,
  isUnlocked,
  hud,
  countries,
  onUnlockWithCode,
  onClose,
  onSetMoney,
  onSetDailyProfit,
  onResetDailyProfit,
  onSetSpeed,
  onUnlockCountry,
}: AdminPanelModalProps) {
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [moneyInput, setMoneyInput] = useState(String(hud.money));
  const [profitInput, setProfitInput] = useState(String(hud.economy.dailyNetProfit));
  const [countryQuery, setCountryQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMoneyInput(String(Math.round(hud.money)));
      setProfitInput(String(Math.round(hud.economy.dailyNetProfit)));
      setAuthError(null);
      if (!isUnlocked) {
        setPasscode('');
      }
    }
  }, [isOpen, isUnlocked, hud.money, hud.economy.dailyNetProfit]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    const list = q
      ? countries.filter(
          (c) =>
            c.nameRu.toLowerCase().includes(q) ||
            c.iso3.toLowerCase().includes(q) ||
            c.continent.toLowerCase().includes(q)
        )
      : countries;
    return [...list].sort((a, b) => {
      if (a.isUnlocked !== b.isUnlocked) return a.isUnlocked ? 1 : -1;
      return a.nameRu.localeCompare(b.nameRu, 'ru');
    });
  }, [countries, countryQuery]);

  if (!isOpen) return null;

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onUnlockWithCode(passcode);
    if (!ok) {
      setAuthError('Неверный код доступа.');
      setPasscode('');
    } else {
      setAuthError(null);
      setPasscode('');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Панель администратора"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-[#0B1523] border border-slate-700 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            {isUnlocked ? (
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            ) : (
              <Lock className="w-5 h-5 text-amber-400" />
            )}
            <h2 className="text-base font-bold text-slate-50">Панель администратора</h2>
          </div>
          <button
            type="button"
            aria-label="Закрыть панель администратора"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isUnlocked ? (
          <form onSubmit={handleSubmitCode} className="p-6 space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed">
              Доступ к изменению бюджета, дневной прибыли, скорости до 10x и открытию стран защищён кодом доступа.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="admin-passcode-input" className="block text-xs font-semibold text-slate-300">
                Код доступа
              </label>
              <input
                id="admin-passcode-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={16}
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="Введите код доступа"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#111F33] border border-slate-700 text-slate-100 text-sm font-mono-tabular focus:outline-none focus:border-sky-400"
              />
            </div>

            {authError && (
              <div role="alert" className="p-2.5 rounded bg-rose-950/90 border border-rose-500/60 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
              >
                Войти
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 overflow-y-auto space-y-5">
            {/* 1. Money Control */}
            <section className="p-4 rounded-lg bg-[#111F33] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>Бюджет корпорации</span>
                </div>
                <span className="text-xs font-mono-tabular text-sky-300 font-semibold">
                  Текущий: {formatMoney(hud.money)}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <label htmlFor="admin-money-input" className="sr-only">
                  Сумма бюджета в долларах
                </label>
                <input
                  id="admin-money-input"
                  type="number"
                  step="1000000"
                  value={moneyInput}
                  onChange={(e) => setMoneyInput(e.target.value)}
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-[#091320] border border-slate-700 text-slate-100 text-xs font-mono-tabular focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = Number(moneyInput);
                    if (Number.isFinite(parsed)) onSetMoney(parsed);
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                >
                  Установить
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetMoney(hud.money + 50_000_000)}
                  className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-slate-200"
                >
                  +$50M
                </button>
                <button
                  type="button"
                  onClick={() => onSetMoney(hud.money + 500_000_000)}
                  className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-slate-200"
                >
                  +$500M
                </button>
                <button
                  type="button"
                  onClick={() => onSetMoney(1_000_000_000)}
                  className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-amber-300"
                >
                  =$1B
                </button>
                <button
                  type="button"
                  onClick={() => onSetMoney(10_000_000_000)}
                  className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-amber-300"
                >
                  =$10B
                </button>
              </div>
            </section>

            {/* 2. Daily Profit Control */}
            <section className="p-4 rounded-lg bg-[#111F33] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <span>Дневная прибыль</span>
                </div>
                <span className="text-xs font-mono-tabular text-emerald-400 font-semibold">
                  {hud.economy.dailyNetProfit >= 0 ? '+' : ''}
                  {formatMoney(hud.economy.dailyNetProfit)} / день
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <label htmlFor="admin-profit-input" className="sr-only">
                  Целевая дневная прибыль в долларах
                </label>
                <input
                  id="admin-profit-input"
                  type="number"
                  step="500000"
                  value={profitInput}
                  onChange={(e) => setProfitInput(e.target.value)}
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-[#091320] border border-slate-700 text-slate-100 text-xs font-mono-tabular focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = Number(profitInput);
                    if (Number.isFinite(parsed)) onSetDailyProfit(parsed);
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                >
                  Применить
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSetDailyProfit(hud.economy.dailyNetProfit + 2_000_000)}
                    className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-emerald-300"
                  >
                    +$2M/д
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetDailyProfit(hud.economy.dailyNetProfit + 15_000_000)}
                    className="px-2.5 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-xs font-mono-tabular text-emerald-300"
                  >
                    +$15M/д
                  </button>
                  <button
                    type="button"
                    onClick={onResetDailyProfit}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                  >
                    Сбросить правку
                  </button>
                </div>
                {hud.adminDailyProfitBonus !== 0 && (
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    Коррекция: {hud.adminDailyProfitBonus > 0 ? '+' : ''}
                    {formatMoney(hud.adminDailyProfitBonus)}/д
                  </span>
                )}
              </div>
            </section>

            {/* 3. Simulation Speed up to 10x */}
            <section className="p-4 rounded-lg bg-[#111F33] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-speed-range" className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  <Gauge className="w-4 h-4 text-sky-400" />
                  <span>Скорость симуляции (до 10x)</span>
                </label>
                <span className="text-sm font-mono-tabular font-bold text-sky-300">{hud.speed}x</span>
              </div>

              <input
                id="admin-speed-range"
                type="range"
                min={1}
                max={10}
                step={1}
                value={Math.max(1, Math.min(10, Math.round(hud.speed || 1)))}
                onChange={(e) => onSetSpeed(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />

              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 4, 6, 8, 10].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onSetSpeed(spd)}
                    className={`px-3 py-1.5 rounded text-xs font-mono-tabular font-bold transition-colors ${
                      hud.speed === spd
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-[#182942] hover:bg-[#22395B] text-slate-200'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </section>

            {/* 4. Instant Country Unlock */}
            <section className="p-4 rounded-lg bg-[#111F33] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  <Globe2 className="w-4 h-4 text-teal-400" />
                  <span>Открытие конкретной страны</span>
                </div>
                <span className="text-xs font-mono-tabular text-slate-400">
                  Открыто: {hud.unlockedCountriesCount}/{hud.totalCountriesCount}
                </span>
              </div>

              <label htmlFor="admin-country-search" className="sr-only">
                Поиск страны по названию или коду ISO3
              </label>
              <input
                id="admin-country-search"
                type="search"
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Поиск страны (например: Россия, США, CRM)..."
                className="w-full px-3 py-2 rounded-lg bg-[#091320] border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
              />

              <div className="max-h-52 overflow-y-auto divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#091320]">
                {filteredCountries.length === 0 ? (
                  <div className="p-3 text-xs text-slate-400 text-center">Страны не найдены.</div>
                ) : (
                  filteredCountries.map((country) => (
                    <div key={country.numericId} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {country.nameRu}{' '}
                          <span className="text-[11px] font-mono-tabular text-slate-400">({country.iso3})</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{country.continent}</div>
                      </div>

                      {country.isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Открыта
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUnlockCountry(country.numericId)}
                          className="px-3 py-1.5 rounded bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shrink-0"
                        >
                          Открыть
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
