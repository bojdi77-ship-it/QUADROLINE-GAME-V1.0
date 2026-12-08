import React, { useState } from 'react';
import { ArrowUpRight, Plane, Plus, Route, ShieldCheck, Trash2, Wrench, X } from 'lucide-react';
import {
  AIRPLANE_MODELS,
  AIRPLANE_UI_ORDER,
  computeAirportUpgradeCost,
  computePlaneCapacity,
  computePlaneSpeed,
  computePlaneUpgradeCost,
} from '../game/economy';
import type { GameSimulation } from '../game/engine';
import { INVALID_AIRPORT_ID } from '../game/pathfinding';
import type { AirplaneModelId, ContinentId } from '../game/types';
import { formatMoney } from './GameHud';
import type { MapSelection } from './WorldMapCanvas';

const CONTINENT_RU: Record<ContinentId, string> = {
  Europe: 'Европа',
  Asia: 'Азия',
  'North America': 'Северная Америка',
  'South America': 'Южная Америка',
  Africa: 'Африка',
  Oceania: 'Океания',
  Antarctica: 'Антарктида',
};

interface InspectorPanelProps {
  sim: GameSimulation;
  selection: MapSelection | null;
  money: number;
  plottingFromAirportId: number | null;
  onClose: () => void;
  onStartPlot: (airportId: number, modelId: AirplaneModelId) => void;
  onUnlockCountry: (countryId: number) => void;
  onUpgradeAirport: (airportId: number) => void;
  onUpgradePlane: (planeId: number, kind: 'speed' | 'capacity') => void;
  onMaintainPlane: (planeId: number) => void;
  onAddPlaneToRoute: (routeId: number, modelId: AirplaneModelId) => void;
  onDeleteRoute: (routeId: number) => void;
  onSelectAirport: (airportId: number) => void;
}

export function InspectorPanel({
  sim,
  selection,
  money,
  plottingFromAirportId,
  onClose,
  onStartPlot,
  onUnlockCountry,
  onUpgradeAirport,
  onUpgradePlane,
  onMaintainPlane,
  onAddPlaneToRoute,
  onDeleteRoute,
  onSelectAirport,
}: InspectorPanelProps) {
  const [chosenModel, setChosenModel] = useState<AirplaneModelId>('regional');

  if (!selection) return null;

  if (selection.type === 'country') {
    const cStat = sim.geo.countries[selection.id];
    const cRt = sim.countries[selection.id];
    if (!cStat || !cRt) return null;

    const countryAirports = sim.geo.airports.filter((a) => a.countryId === cStat.numericId);
    const canAfford = money >= cStat.unlockCost;

    return (
      <aside
        aria-label={`Инспектор страны ${cStat.nameRu}`}
        className="fixed bottom-16 left-3 right-3 sm:bottom-auto sm:left-auto sm:top-20 sm:right-4 z-20 sm:w-[350px] max-h-[54vh] sm:max-h-[calc(100vh-168px)] overflow-y-auto rounded-lg bg-[#0B1523]/95 border border-slate-700/80 shadow-2xl p-4 pointer-events-auto"
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="text-xs text-slate-400">
              {CONTINENT_RU[cStat.continent]} · {cStat.iso3} · {cStat.isCrimea ? 'Независимое государство (2013)' : cStat.isSnowy ? 'Арктическая / полярная зона' : 'Суверенная территория'}
            </div>
            <h2 className="text-lg font-bold text-slate-50">{cStat.nameRu}</h2>
          </div>
          <button
            type="button"
            aria-label="Закрыть инспектор"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-4 text-xs">
          <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
            <div className="text-slate-400">Индекс ВВП</div>
            <div className="text-sm font-bold text-slate-100 font-mono-tabular mt-0.5">
              x{cStat.baseGdpIndex.toFixed(2)}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
            <div className="text-slate-400">Сбор за посадку</div>
            <div className="text-sm font-bold text-slate-100 font-mono-tabular mt-0.5">
              ${cStat.landingFee}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
            <div className="text-slate-400">Налог / спрос</div>
            <div className="text-sm font-bold text-slate-100 font-mono-tabular mt-0.5">
              {Math.round(cStat.taxRate * 100)}% · x{cRt.demandMultiplier.toFixed(1)}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
            <div className="text-slate-400">Связанность</div>
            <div className="text-sm font-bold text-sky-300 font-mono-tabular mt-0.5">
              {cRt.connectivityIndex.toFixed(2)}
            </div>
          </div>
        </div>

        {!cRt.isUnlocked ? (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-300 leading-relaxed">
              Откройте воздушное пространство этой страны, чтобы получить доступ к её аэропортам ({countryAirports.length}) и запустить международные рейсы.
            </p>
            <button
              type="button"
              disabled={!canAfford}
              onClick={() => onUnlockCountry(cStat.numericId)}
              className={`w-full py-2.5 px-4 rounded-lg font-semibold text-sm transition-colors ${
                canAfford
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Открыть страну ({formatMoney(cStat.unlockCost)})
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Воздушное пространство открыто</span>
            </div>
            <div className="space-y-1.5">
              {countryAirports.map((ap) => {
                const apRt = sim.airports[ap.id];
                return (
                  <button
                    key={ap.id}
                    type="button"
                    onClick={() => onSelectAirport(ap.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded bg-[#111F33] hover:bg-[#172A45] border border-slate-800 text-left text-xs transition-colors"
                  >
                    <div>
                      <span className="font-mono-tabular font-bold text-sky-300">{ap.iata}</span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="font-medium text-slate-100">{ap.nameRu}</span>
                    </div>
                    <span className="font-mono-tabular text-slate-400">
                      {apRt.totalWaiting}/{apRt.maxCapacity}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    );
  }

  // AIRPORT INSPECTOR
  const apStat = sim.geo.airports[selection.id];
  const apRt = sim.airports[selection.id];
  if (!apStat || !apRt) return null;
  const country = sim.geo.countries[apStat.countryId];
  const upgradeCost = computeAirportUpgradeCost(apRt.level);
  const canUpgradeAirport = apRt.level < 8 && money >= upgradeCost;
  const loadPct = Math.min(150, Math.round((apRt.totalWaiting / Math.max(1, apRt.maxCapacity)) * 100));
  const overloaded = apRt.totalWaiting > apRt.maxCapacity;

  const connectedRoutes = sim.routes.filter((r) => r.airportA === apStat.id || r.airportB === apStat.id);
  const topCohorts = [...apRt.waitingCohorts].sort((a, b) => b.count - a.count).slice(0, 5);
  const hasSupersonic = sim.hasMegaProject('supersonic_rd');

  return (
    <aside
      aria-label={`Инспектор аэропорта ${apStat.nameRu}`}
      className="fixed bottom-16 left-3 right-3 sm:bottom-auto sm:left-auto sm:top-20 sm:right-4 z-20 sm:w-[370px] max-h-[56vh] sm:max-h-[calc(100vh-168px)] overflow-y-auto rounded-lg bg-[#0B1523]/95 border border-slate-700/80 shadow-2xl p-4 pointer-events-auto space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs text-slate-400">
            <span className="font-mono-tabular text-sky-300 font-semibold">{apStat.iata}</span> · {country.nameRu}
            {country.isCrimea ? ' (Независимый Крым)' : ''}
          </div>
          <h2 className="text-lg font-bold text-slate-50">{apStat.nameRu}</h2>
        </div>
        <button
          type="button"
          aria-label="Закрыть инспектор"
          onClick={onClose}
          className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Terminal Capacity & Overflow Bar */}
      <div className="p-3 rounded-lg bg-[#111F33] border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">
            Терминал ур. <strong className="font-mono-tabular text-slate-50">{apRt.level}/8</strong>
          </span>
          <span className={`font-mono-tabular font-semibold ${overloaded ? 'text-rose-400' : 'text-slate-200'}`}>
            {apRt.totalWaiting} / {apRt.maxCapacity} пасс.
          </span>
        </div>

        <div className="h-2 w-full rounded bg-slate-800 overflow-hidden">
          <div
            className={`h-full ${
              overloaded ? 'bg-rose-500' : loadPct > 72 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, loadPct)}%` }}
          />
        </div>

        {overloaded && (
          <div className="text-xs text-rose-300 font-mono-tabular">
            Перегрузка! До закрытия хаба: {apRt.overflowTimer.toFixed(1)} сек
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={!canUpgradeAirport}
            onClick={() => onUpgradeAirport(apStat.id)}
            className={`flex-1 py-2 px-3 rounded text-xs font-semibold transition-colors ${
              canUpgradeAirport
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {apRt.level >= 8 ? 'Макс. уровень' : `Расширить (${formatMoney(upgradeCost)})`}
          </button>
        </div>
      </div>

      {/* Plot New Route Section */}
      <div className="p-3 rounded-lg bg-[#111F33] border border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-200">Новый авиамаршрут</span>
          <span className="text-slate-400">Выбор борта</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {AIRPLANE_UI_ORDER.map((mId) => {
            const spec = AIRPLANE_MODELS[mId];
            const locked = Boolean(spec.unlockTechId && !hasSupersonic);
            const selected = chosenModel === mId;
            return (
              <button
                key={mId}
                type="button"
                disabled={locked}
                onClick={() => setChosenModel(mId)}
                title={`${spec.name} · ${spec.baseCapacity} мест · ${spec.maxRangeKm} км · ${formatMoney(spec.purchaseCost)}`}
                className={`py-1.5 px-1.5 rounded text-left border transition-colors ${
                  locked
                    ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                    : selected
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-900/70 border-slate-700/70 text-slate-200 hover:border-slate-500'
                }`}
              >
                <div className="text-[11px] font-mono-tabular font-bold leading-tight truncate">
                  {spec.shortName}
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400 leading-tight mt-0.5">
                  {spec.baseCapacity}м · {formatMoney(spec.purchaseCost)}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded bg-[#0C1728] border border-slate-800/90 px-2.5 py-2 text-[11px] space-y-0.5">
          <div className="font-semibold text-slate-100 truncate">{AIRPLANE_MODELS[chosenModel].name}</div>
          <div className="text-slate-400 flex items-center justify-between font-mono-tabular">
            <span>
              {AIRPLANE_MODELS[chosenModel].baseCapacity} мест · {AIRPLANE_MODELS[chosenModel].maxRangeKm.toLocaleString('ru-RU')} км · {AIRPLANE_MODELS[chosenModel].baseSpeedKmPerDay} км/д
            </span>
            <span className="text-sky-300 font-semibold">{formatMoney(AIRPLANE_MODELS[chosenModel].purchaseCost)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartPlot(apStat.id, chosenModel)}
          className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
            plottingFromAirportId === apStat.id
              ? 'bg-amber-500 text-slate-950'
              : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
          }`}
        >
          <Route className="w-3.5 h-3.5" />
          <span>{plottingFromAirportId === apStat.id ? 'Кликните целевой аэропорт...' : 'Проложить маршрут'}</span>
        </button>
      </div>

      {/* Waiting Cohorts & Transit Preview */}
      {topCohorts.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-slate-300 mb-1.5">Очередь пассажиров и транзит</h3>
          <div className="space-y-1">
            {topCohorts.map((coh) => {
              const dest = sim.geo.airports[coh.destinationId];
              const hasPath = coh.nextHopId !== INVALID_AIRPORT_ID;
              const hop = hasPath ? sim.geo.airports[coh.nextHopId] : null;
              return (
                <div
                  key={coh.destinationId}
                  className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#111F33]/80 border border-slate-800/80"
                >
                  <div className="truncate pr-2">
                    <span className="font-mono-tabular font-semibold text-slate-200">{dest?.iata}</span>{' '}
                    <span className="text-slate-300">{dest?.nameRu}</span>
                    {hop && hop.id !== dest?.id && (
                      <span className="text-sky-400 ml-1.5 text-[11px]">· через {hop.iata}</span>
                    )}
                    {!hasPath && <span className="text-rose-400 ml-1.5 text-[11px]">· нет рейса</span>}
                  </div>
                  <span className="font-mono-tabular font-semibold text-slate-100">{coh.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Routes & Fleet */}
      <div>
        <h3 className="text-xs font-semibold text-slate-300 mb-1.5">
          Рейсы и самолёты ({connectedRoutes.length})
        </h3>
        {connectedRoutes.length === 0 ? (
          <p className="text-xs text-slate-500">Нет активных линий. Нажмите «Проложить маршрут».</p>
        ) : (
          <div className="space-y-2.5">
            {connectedRoutes.map((route) => {
              const otherId = route.airportA === apStat.id ? route.airportB : route.airportA;
              const other = sim.geo.airports[otherId];
              const planes = sim.airplanes.filter((p) => p.routeId === route.id);
              const spec = AIRPLANE_MODELS[chosenModel];
              const canAddPlane =
                money >= spec.purchaseCost &&
                route.distanceKm <= spec.maxRangeKm &&
                (!spec.unlockTechId || hasSupersonic);

              return (
                <div key={route.id} className="p-2.5 rounded-lg bg-[#111F33] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectAirport(otherId)}
                      className="flex items-center gap-1 text-xs font-bold text-slate-100 hover:text-sky-300"
                    >
                      <span>
                        {apStat.iata} — {other.iata} ({other.nameRu})
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Удалить маршрут ${apStat.iata}-${other.iata}`}
                      onClick={() => onDeleteRoute(route.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular">
                    <span>{Math.round(route.distanceKm)} км</span>
                    <span className={route.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      Профит: {formatMoney(route.totalProfit)}
                    </span>
                  </div>

                  {/* Assigned Airplanes */}
                  <div className="space-y-1.5">
                    {planes.map((plane) => {
                      const pSpec = AIRPLANE_MODELS[plane.modelId];
                      const cap = computePlaneCapacity(pSpec, plane.capacityLevel);
                      const spd = Math.round(computePlaneSpeed(pSpec, plane.speedLevel));
                      const spdCost = computePlaneUpgradeCost(plane.speedLevel, pSpec.purchaseCost);
                      const capCost = computePlaneUpgradeCost(plane.capacityLevel, pSpec.purchaseCost);

                      return (
                        <div
                          key={plane.id}
                          className="px-2 py-1.5 rounded bg-[#0C1728] border border-slate-800/90 text-[11px]"
                        >
                          <div className="flex items-center justify-between text-slate-200 mb-1">
                            <span className="flex items-center gap-1 font-semibold">
                              <Plane className="w-3 h-3 text-sky-400" />
                              {pSpec.shortName}
                            </span>
                            <span className="font-mono-tabular text-slate-400">
                              {plane.onboardCount}/{cap} · {spd} км/д
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={plane.speedLevel >= 5 || money < spdCost}
                              onClick={() => onUpgradePlane(plane.id, 'speed')}
                              className="flex-1 py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-mono-tabular"
                            >
                              {plane.speedLevel >= 5 ? 'Скор. MAX' : `Скор.+ (${formatMoney(spdCost)})`}
                            </button>
                            <button
                              type="button"
                              disabled={plane.capacityLevel >= 5 || money < capCost}
                              onClick={() => onUpgradePlane(plane.id, 'capacity')}
                              className="flex-1 py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-mono-tabular"
                            >
                              {plane.capacityLevel >= 5 ? 'Мест MAX' : `Мест+ (${formatMoney(capCost)})`}
                            </button>
                            {plane.wear > 25 && (
                              <button
                                type="button"
                                title="Техобслуживание борта"
                                onClick={() => onMaintainPlane(plane.id)}
                                className="p-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300"
                              >
                                <Wrench className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={!canAddPlane}
                    onClick={() => onAddPlaneToRoute(route.id, chosenModel)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-sky-300 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить {spec.shortName} ({formatMoney(spec.purchaseCost)})</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
