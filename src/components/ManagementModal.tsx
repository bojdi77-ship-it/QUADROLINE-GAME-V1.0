import React, { useRef } from 'react';
import { CheckCircle2, Cloud, Download, Loader2, Trash2, Upload, X } from 'lucide-react';
import type { CloudSaveSummary } from '../firebase/cloudSaves';
import type { HudSnapshot } from '../game/types';
import { formatMoney } from './GameHud';

interface ManagementModalProps {
  tab: 'contracts' | 'economy' | 'saves' | null;
  hud: HudSnapshot;
  cloudSaves: CloudSaveSummary[];
  cloudBusy: boolean;
  saveStatusMsg: string | null;
  onChangeTab: (tab: 'contracts' | 'economy' | 'saves') => void;
  onClose: () => void;
  onPurchaseMegaProject: (id: string) => void;
  onSaveCloudSlot: (slotId: string, slotName: string) => void;
  onLoadCloudSlot: (slotId: string) => void;
  onDeleteCloudSlot: (slotId: string) => void;
  onDownloadBinaryFile: () => void;
  onImportBinaryFile: (file: File) => void;
}

export function ManagementModal({
  tab,
  hud,
  cloudSaves,
  cloudBusy,
  saveStatusMsg,
  onChangeTab,
  onClose,
  onPurchaseMegaProject,
  onSaveCloudSlot,
  onLoadCloudSlot,
  onDeleteCloudSlot,
  onDownloadBinaryFile,
  onImportBinaryFile,
}: ManagementModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  if (!tab) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Управление корпорацией"
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-lg bg-[#0B1523] border border-slate-700 shadow-2xl overflow-hidden"
      >
        {/* Header + Tabs */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'contracts', label: 'Контракты' },
                { id: 'economy', label: 'Экономика и R&D' },
                { id: 'saves', label: 'Облако и сейвы' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === t.id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'contracts' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Выполняйте государственные и коммерческие контракты для получения целевых грантов и развития сети.
              </p>
              {hud.contracts.map((c) => {
                const pct = Math.min(100, Math.round((c.currentValue / Math.max(1, c.targetValue)) * 100));
                return (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-lg bg-[#111F33] border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                        {c.completed && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                        <span>{c.titleRu}</span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-emerald-400 whitespace-nowrap">
                        +{formatMoney(c.rewardMoney)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{c.descriptionRu}</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 rounded bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${c.completed ? 'bg-emerald-500' : 'bg-sky-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-xs text-slate-300">
                        {Math.min(c.currentValue, c.targetValue)} / {c.targetValue}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'economy' && (
            <div className="space-y-5">
              {/* Daily P&L Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">Выручка / день</div>
                  <div className="text-base font-bold text-emerald-400 font-mono-tabular mt-0.5">
                    +{formatMoney(hud.economy.dailyRevenue)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">Топливо (x{hud.economy.oilPriceMultiplier.toFixed(2)})</div>
                  <div className="text-base font-bold text-rose-400 font-mono-tabular mt-0.5">
                    -{formatMoney(hud.economy.dailyFuelOpex)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">Сборы и ТО</div>
                  <div className="text-base font-bold text-rose-400 font-mono-tabular mt-0.5">
                    -{formatMoney(hud.economy.dailyLandingFees + hud.economy.dailyMaintenance)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">
                    Налог ({Math.round(hud.economy.effectiveTaxRate * 100)}%)
                  </div>
                  <div className="text-base font-bold text-amber-400 font-mono-tabular mt-0.5">
                    -{formatMoney(hud.economy.dailyTax)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">Рейтинг компании</div>
                  <div className="text-base font-bold text-sky-300 font-mono-tabular mt-0.5">
                    x{hud.companyRating.toFixed(2)}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#111F33] border border-slate-800">
                  <div className="text-slate-400">Транзит пассажиров</div>
                  <div className="text-base font-bold text-slate-100 font-mono-tabular mt-0.5">
                    {hud.totalTransitServed.toLocaleString('ru-RU')}
                  </div>
                </div>
              </div>

              {/* Mega-Projects Money Sinks */}
              <div>
                <h3 className="text-sm font-bold text-slate-100 mb-2">Корпоративные мега-проекты (R&D)</h3>
                <div className="space-y-2.5">
                  {hud.megaProjects.map((mp) => {
                    const canBuy = !mp.purchased && hud.money >= mp.cost;
                    return (
                      <div
                        key={mp.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#111F33] border border-slate-800"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-100">
                            {mp.nameRu}{' '}
                            <span className="text-xs font-mono-tabular text-sky-300 ml-1">· {mp.effectLabelRu}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{mp.descriptionRu}</p>
                        </div>
                        <button
                          type="button"
                          disabled={mp.purchased || !canBuy}
                          onClick={() => onPurchaseMegaProject(mp.id)}
                          className={`px-3.5 py-2 rounded text-xs font-bold whitespace-nowrap transition-colors ${
                            mp.purchased
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                              : canBuy
                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {mp.purchased ? 'Реализовано' : `Инвестировать ${formatMoney(mp.cost)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'saves' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#111F33] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                    <Cloud className="w-4 h-4 text-sky-400" />
                    <span>Облачные сохранения (Google Account)</span>
                  </div>
                  {cloudBusy && <Loader2 className="w-4 h-4 animate-spin text-sky-400" />}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'autosave', label: 'Автосейв в облако' },
                    { id: 'slot_1', label: 'Сохранить в Слот 1' },
                    { id: 'slot_2', label: 'Сохранить в Слот 2' },
                  ].map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => onSaveCloudSlot(slot.id, slot.id === 'autosave' ? 'Автосохранение' : slot.label.replace('Сохранить в ', ''))}
                      className="py-2 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs transition-colors"
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>

                {cloudSaves.length === 0 ? (
                  <p className="text-xs text-slate-400">Облачных сохранений пока нет.</p>
                ) : (
                  <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#091320]">
                    {cloudSaves.map((save) => (
                      <div key={save.slotId} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">{save.slotName}</div>
                          <div className="text-[11px] text-slate-400 font-mono-tabular">
                            {save.dateLabel} · {formatMoney(save.money)} · Стран: {save.unlockedCountriesCount} · Рейсов: {save.activeRoutesCount}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={() => onLoadCloudSlot(save.slotId)}
                            className="px-3 py-1.5 rounded bg-[#182942] hover:bg-[#22395B] text-sky-300 font-semibold text-xs"
                          >
                            Загрузить
                          </button>
                          <button
                            type="button"
                            disabled={cloudBusy}
                            aria-label={`Удалить сохранение ${save.slotName}`}
                            onClick={() => onDeleteCloudSlot(save.slotId)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Local Binary Export / Import */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onDownloadBinaryFile}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#111F33] hover:bg-[#182B47] border border-slate-700 text-slate-100 font-semibold text-sm transition-colors"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  <span>Скачать файл .gat2013</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#111F33] hover:bg-[#182B47] border border-slate-700 text-slate-100 font-semibold text-sm transition-colors"
                >
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>Загрузить файл .gat2013</span>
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

              {saveStatusMsg && (
                <div className="p-3 rounded bg-[#111F33] border border-sky-500/40 text-xs text-sky-200 font-mono-tabular">
                  {saveStatusMsg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

