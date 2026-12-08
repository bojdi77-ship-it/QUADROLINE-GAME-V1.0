import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { GameHud, formatMoney } from './components/GameHud';
import { GoogleAuthGate } from './components/GoogleAuthGate';
import { InspectorPanel } from './components/InspectorPanel';
import { ManagementModal } from './components/ManagementModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapCanvas, type MapSelection, type WorldMapHandle } from './components/WorldMapCanvas';
import { auth, signInWithGoogle, signOutUser } from './firebase/client';
import {
  deleteCloudSlot,
  listCloudSaves,
  loadCloudSlot,
  saveCloudSlot,
  upsertUserProfile,
  type CloudSaveSummary,
} from './firebase/cloudSaves';
import { verifyAdminPasscode } from './game/adminAuth';
import { GameSimulation } from './game/engine';
import { musicPlayer } from './game/music';
import { soundFx } from './game/sound';
import type { AirplaneModelId, HudSnapshot, ScenarioId } from './game/types';

export default function App() {
  const simRef = useRef<GameSimulation>(null as unknown as GameSimulation);
  if (!simRef.current) {
    simRef.current = new GameSimulation();
  }

  const mapRef = useRef<WorldMapHandle | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSaves, setCloudSaves] = useState<CloudSaveSummary[]>([]);
  const [cloudBusy, setCloudBusy] = useState(false);

  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('standard_2013');
  const [hud, setHud] = useState<HudSnapshot>(() => simRef.current!.getHudSnapshot());
  const [selection, setSelection] = useState<MapSelection | null>(null);
  const [plottingState, setPlottingState] = useState<{ fromAirportId: number; modelId: AirplaneModelId } | null>(null);
  const [modalTab, setModalTab] = useState<'contracts' | 'economy' | 'saves' | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [musicState, setMusicState] = useState(() => ({
    title: musicPlayer.getCurrentTrack().title,
    playing: musicPlayer.isPlaying(),
  }));
  const [toastMsg, setToastMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [saveStatusMsg, setSaveStatusMsg] = useState<string | null>(null);

  const lastAutosaveDayRef = useRef(0);
  const lastAutosaveTimeRef = useRef(0);
  const syncedUidRef = useRef<string | null>(null);
  const autostartDoneRef = useRef(false);

  const syncHudNow = useCallback(() => {
    const sim = simRef.current!;
    const snap = sim.getHudSnapshot();
    document.body.dataset.state = authReady && user ? snap.screen : 'auth';
    setHud(snap);
  }, [authReady, user]);

  const showToast = useCallback((text: string, isError = false) => {
    setToastMsg({ text, isError });
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  // Subscribe to Google Auth session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && nextUser.emailVerified) {
        setUser(nextUser);
        setAuthError(null);
        setAuthReady(true);

        if (syncedUidRef.current !== nextUser.uid) {
          syncedUidRef.current = nextUser.uid;
          setIsAdminUnlocked(false);
          try {
            setCloudBusy(true);
            await upsertUserProfile(nextUser, simRef.current!.scenario);
            const saves = await listCloudSaves(nextUser.uid);
            setCloudSaves(saves);
          } catch (err) {
            console.error(err);
            showToast('Не удалось загрузить профиль и облачные сохранения.', true);
          } finally {
            setCloudBusy(false);
          }
        }
      } else {
        syncedUidRef.current = null;
        setUser(null);
        setCloudSaves([]);
        setIsAdminUnlocked(false);
        setAdminOpen(false);
        setModalTab(null);
        simRef.current!.screen = 'title';
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [showToast]);

  // Update body[data-state] when auth readiness changes
  useEffect(() => {
    syncHudNow();
  }, [syncHudNow]);

  // Subscribe to alternating soundtrack changes
  useEffect(() => {
    const unsub = musicPlayer.subscribe(() => {
      setMusicState({
        title: musicPlayer.getCurrentTrack().title,
        playing: musicPlayer.isPlaying(),
      });
    });

    const unlockAudio = () => {
      musicPlayer.startOnGesture();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      unsub();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Cloud save helper
  const persistCloudSlot = useCallback(
    async (slotId: string, slotName: string, silent = false): Promise<boolean> => {
      if (!user) return false;
      const sim = simRef.current!;
      try {
        if (!silent) setCloudBusy(true);
        const bin = sim.exportBinarySave();
        const snap = sim.getHudSnapshot();
        await saveCloudSlot(user.uid, {
          slotId,
          slotName,
          scenario: snap.scenario,
          dateLabel: snap.dateLabel,
          gameDay: snap.gameDay,
          money: snap.money,
          unlockedCountriesCount: snap.unlockedCountriesCount,
          activeRoutesCount: snap.activeRoutesCount,
          totalPassengersServed: snap.totalPassengersServed,
          binaryPayload: bin,
        });
        lastAutosaveDayRef.current = snap.gameDay;
        lastAutosaveTimeRef.current = Date.now();

        const updatedSummary: CloudSaveSummary = {
          slotId,
          slotName,
          scenario: snap.scenario,
          dateLabel: snap.dateLabel,
          gameDay: snap.gameDay,
          money: snap.money,
          unlockedCountriesCount: snap.unlockedCountriesCount,
          activeRoutesCount: snap.activeRoutesCount,
          totalPassengersServed: snap.totalPassengersServed,
          updatedAtMs: Date.now(),
        };
        setCloudSaves((prev) => {
          const filtered = prev.filter((s) => s.slotId !== slotId);
          return [updatedSummary, ...filtered].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        });

        if (!silent) {
          const msg = `Сохранено в облако (${slotName}): ${bin.byteLength.toLocaleString('ru-RU')} байт.`;
          setSaveStatusMsg(msg);
          showToast('Прогресс сохранён в облако Google!');
          soundFx.upgrade();
        }
        return true;
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'Ошибка облачного сохранения.', true);
        }
        return false;
      } finally {
        if (!silent) setCloudBusy(false);
      }
    },
    [showToast, user]
  );

  // Unified Simulation + Canvas2D Loop (single rAF, HUD state throttled to ~4 Hz when running)
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current!;
      const prevScreen = sim.screen;
      sim.step(dt);
      mapRef.current?.renderFrame(now, dt);

      const screenChanged = sim.screen !== prevScreen;
      const shouldTickHud = sim.screen === 'playing' && sim.speed > 0;
      if (shouldTickHud) {
        hudTimer += dt;
      }

      if (screenChanged || (shouldTickHud && hudTimer >= 0.25)) {
        hudTimer = 0;
        const snap = sim.getHudSnapshot();
        document.body.dataset.state = authReady && user ? snap.screen : 'auth';
        setHud(snap);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [authReady, user]);

  // Quota-safe periodic cloud autosave during active play (every >= 45s & >= 1.5 game days)
  useEffect(() => {
    if (!user || hud.screen !== 'playing' || hud.speed === 0) return;
    const now = Date.now();
    if (now - lastAutosaveTimeRef.current >= 45_000 && hud.gameDay - lastAutosaveDayRef.current >= 1.5) {
      void persistCloudSlot('autosave', 'Автосохранение', true);
    }
  }, [hud.gameDay, hud.screen, hud.speed, persistCloudSlot, user]);

  const handleStartGame = useCallback(
    (scenarioOverride?: ScenarioId) => {
      if (!user) return;
      const sim = simRef.current!;
      const targetScenario = scenarioOverride ?? selectedScenario;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      sim.startNewGame(targetScenario);
      lastAutosaveDayRef.current = 0;
      lastAutosaveTimeRef.current = Date.now();
      setSelection(null);
      setPlottingState(null);
      setModalTab(null);
      setAdminOpen(false);

      const sip = sim.findAirportByIata('SIP');
      if (sip) {
        mapRef.current?.focusOnWorldPoint(sip.worldX - 40, sip.worldY - 25, 2.5);
      }
      musicPlayer.startOnGesture();
      soundFx.routeCreated();
      syncHudNow();
      void upsertUserProfile(user, targetScenario).catch(() => {});
    },
    [selectedScenario, syncHudNow, user]
  );

  // Respect ?autostart=1 ONLY once authenticated via Google Account
  useEffect(() => {
    if (!authReady || !user || autostartDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartDoneRef.current = true;
      handleStartGame('standard_2013');
    }
  }, [authReady, handleStartGame, user]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      musicPlayer.startOnGesture();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось выполнить вход через Google.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Окно входа Google было закрыто. Повторите попытку для входа.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Браузер заблокировал всплывающее окно Google. Разрешите pop-up и попробуйте снова.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (simRef.current!.screen === 'playing' && simRef.current!.gameDay > 0.2) {
      await persistCloudSlot('autosave', 'Автосохранение', true);
    }
    await signOutUser();
    setSelection(null);
    setPlottingState(null);
    setModalTab(null);
    setAdminOpen(false);
    setIsAdminUnlocked(false);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!authReady || !user) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const sim = simRef.current!;

      if (adminOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setAdminOpen(false);
        }
        return;
      }

      if (sim.screen === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (e.code === 'KeyM') {
        const nextMuted = !soundFx.muted;
        soundFx.muted = nextMuted;
        musicPlayer.setMuted(nextMuted);
        setMuted(nextMuted);
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (plottingState) {
          setPlottingState(null);
          return;
        }
        if (modalTab) {
          setModalTab(null);
          return;
        }
        if (e.code === 'Escape' && selection && sim.screen === 'playing') {
          setSelection(null);
          return;
        }
        if (sim.screen === 'playing') {
          sim.screen = 'paused';
          if (sim.gameDay - lastAutosaveDayRef.current >= 0.2 && Date.now() - lastAutosaveTimeRef.current >= 5000) {
            void persistCloudSlot('autosave', 'Автосохранение', true);
          }
          syncHudNow();
        } else if (sim.screen === 'paused') {
          sim.screen = 'playing';
          syncHudNow();
        }
        return;
      }

      if (sim.screen === 'playing') {
        if (e.code === 'Space') {
          e.preventDefault();
          sim.setGameSpeed(sim.speed === 0 ? 1 : 0);
          syncHudNow();
        } else if (e.code === 'Digit1') {
          sim.setGameSpeed(1);
          syncHudNow();
        } else if (e.code === 'Digit2') {
          sim.setGameSpeed(2);
          syncHudNow();
        } else if (e.code === 'Digit3') {
          sim.setGameSpeed(4);
          syncHudNow();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adminOpen, authReady, handleStartGame, modalTab, persistCloudSlot, plottingState, selection, syncHudNow, user]);

  const handlePlotTarget = (targetAirportId: number) => {
    if (!plottingState) return;
    const sim = simRef.current!;
    const res = sim.createRoute(plottingState.fromAirportId, targetAirportId, plottingState.modelId);
    setPlottingState(null);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Не удалось создать маршрут.', true);
    } else {
      soundFx.routeCreated();
      showToast('Маршрут запущен!');
    }
    syncHudNow();
  };

  const handleUnlockCountry = (countryId: number) => {
    const res = simRef.current!.unlockCountry(countryId);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Ошибка открытия страны.', true);
    } else {
      soundFx.unlockCountry();
      showToast('Страна открыта!');
    }
    syncHudNow();
  };

  const handleUpgradeAirport = (airportId: number) => {
    const res = simRef.current!.upgradeAirport(airportId);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Ошибка улучшения.', true);
    } else {
      soundFx.upgrade();
    }
    syncHudNow();
  };

  const handleUpgradePlane = (planeId: number, kind: 'speed' | 'capacity') => {
    const res = simRef.current!.upgradeAirplane(planeId, kind);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Недостаточно средств.', true);
    } else {
      soundFx.upgrade();
    }
    syncHudNow();
  };

  const handleMaintainPlane = (planeId: number) => {
    const res = simRef.current!.maintainAirplane(planeId);
    if (!res.ok) showToast(res.error ?? 'Ошибка ТО.', true);
    else soundFx.upgrade();
    syncHudNow();
  };

  const handleAddPlaneToRoute = (routeId: number, modelId: AirplaneModelId) => {
    const res = simRef.current!.addPlaneToRoute(routeId, modelId);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Не удалось добавить борт.', true);
    } else {
      soundFx.routeCreated();
    }
    syncHudNow();
  };

  const handleDeleteRoute = (routeId: number) => {
    simRef.current!.deleteRoute(routeId);
    soundFx.click();
    syncHudNow();
  };

  const handlePurchaseMegaProject = (id: string) => {
    const res = simRef.current!.purchaseMegaProject(id);
    if (!res.ok) {
      soundFx.alert();
      showToast(res.error ?? 'Ошибка.', true);
    } else {
      soundFx.unlockCountry();
      showToast('Мега-проект реализован!');
    }
    syncHudNow();
  };

  const handleLoadCloudSlot = async (slotId: string) => {
    if (!user) return;
    setCloudBusy(true);
    try {
      const { summary, binaryPayload } = await loadCloudSlot(user.uid, slotId);
      simRef.current!.importBinarySave(binaryPayload);
      lastAutosaveDayRef.current = simRef.current!.gameDay;
      lastAutosaveTimeRef.current = Date.now();
      setSelection(null);
      setPlottingState(null);
      setModalTab(null);
      setSaveStatusMsg(`Загружено из облака: ${summary.slotName} (${binaryPayload.byteLength.toLocaleString('ru-RU')} байт).`);
      showToast(`Сохранение «${summary.slotName}» загружено!`);
      soundFx.unlockCountry();
      syncHudNow();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось загрузить облачное сохранение.', true);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteCloudSlot = async (slotId: string) => {
    if (!user) return;
    setCloudBusy(true);
    try {
      await deleteCloudSlot(user.uid, slotId);
      setCloudSaves((prev) => prev.filter((s) => s.slotId !== slotId));
      showToast('Облачное сохранение удалено.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка удаления сохранения.', true);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDownloadBinaryFile = () => {
    const bin = simRef.current!.exportBinarySave();
    const copy = new Uint8Array(bin.byteLength);
    copy.set(bin);
    const blob = new Blob([copy.buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `global_air_2013_day${Math.floor(simRef.current!.gameDay)}.gat2013`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveStatusMsg(`Экспортирован бинарный файл (${bin.byteLength.toLocaleString('ru-RU')} байт).`);
  };

  const handleImportBinaryFile = async (file: File) => {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      simRef.current!.importBinarySave(buf);
      setSelection(null);
      setPlottingState(null);
      setModalTab(null);
      setSaveStatusMsg(`Импортирован файл ${file.name} (${buf.byteLength.toLocaleString('ru-RU')} байт).`);
      showToast('Файл .gat2013 успешно загружен!');
      soundFx.unlockCountry();
      syncHudNow();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка чтения .gat2013 файла.', true);
    }
  };

  const sim = simRef.current!;
  const plottingFromLabel =
    plottingState !== null ? `${sim.geo.airports[plottingState.fromAirportId]?.nameRu} (${sim.geo.airports[plottingState.fromAirportId]?.iata})` : null;

  const adminCountries = useMemo(
    () =>
      sim.geo.countries.map((c) => ({
        numericId: c.numericId,
        nameRu: c.nameRu,
        iso3: c.iso3,
        continent: c.continent,
        isUnlocked: Boolean(sim.countries[c.numericId]?.isUnlocked),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hud.unlockedCountriesCount, hud.scenario, adminOpen]
  );

  const isAuthenticated = authReady && Boolean(user);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#091320]">
      {/* Isolated Full-Viewport Canvas2D Map */}
      <WorldMapCanvas
        ref={mapRef}
        simRef={simRef}
        selection={selection}
        plottingFromAirportId={plottingState?.fromAirportId ?? null}
        onSelect={(sel) => {
          if (!isAuthenticated) return;
          setSelection(sel);
          if (sel) soundFx.click();
        }}
        onPlotTarget={handlePlotTarget}
        onCancelPlot={() => setPlottingState(null)}
      />

      {/* Mandatory Google Account Launch Gate */}
      {!isAuthenticated && (
        <GoogleAuthGate
          authReady={authReady}
          signingIn={signingIn}
          authError={authError}
          onSignIn={handleGoogleSignIn}
        />
      )}

      {/* Title Screen Overlay */}
      {isAuthenticated && hud.screen === 'title' && user && (
        <TitleScreen
          selectedScenario={selectedScenario}
          userDisplayName={user.displayName || 'Диспетчер'}
          userEmail={user.email || ''}
          cloudSaves={cloudSaves}
          cloudBusy={cloudBusy}
          onSelectScenario={setSelectedScenario}
          onStartGame={() => handleStartGame()}
          onLoadCloudSave={handleLoadCloudSlot}
          onImportBinaryFile={handleImportBinaryFile}
          onSignOut={handleSignOut}
        />
      )}

      {/* Playing HUD */}
      {isAuthenticated && hud.screen !== 'title' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            musicTrackTitle={musicState.title}
            musicPlaying={musicState.playing}
            plottingFromLabel={plottingFromLabel}
            onSetSpeed={(spd) => {
              sim.setGameSpeed(spd);
              syncHudNow();
            }}
            onToggleMute={() => {
              const nextMuted = !soundFx.muted;
              soundFx.muted = nextMuted;
              musicPlayer.setMuted(nextMuted);
              setMuted(nextMuted);
            }}
            onNextTrack={() => {
              musicPlayer.nextTrack(true);
              soundFx.click();
            }}
            onOpenPause={() => {
              sim.screen = 'paused';
              if (sim.gameDay - lastAutosaveDayRef.current >= 0.2 && Date.now() - lastAutosaveTimeRef.current >= 5000) {
                void persistCloudSlot('autosave', 'Автосохранение', true);
              }
              syncHudNow();
            }}
            onOpenAdmin={() => setAdminOpen(true)}
            onOpenModal={(tab) => setModalTab(tab)}
            onFocusCrimea={() => {
              const crm = sim.geo.countryByIsoNum.get('CRM');
              if (crm) {
                mapRef.current?.focusOnWorldPoint(crm.centroid[0], crm.centroid[1], 4.2);
                setSelection({ type: 'country', id: crm.numericId });
              }
            }}
            onFocusAirport={(airportId) => {
              const ap = sim.geo.airports[airportId];
              if (ap) {
                mapRef.current?.focusOnWorldPoint(ap.worldX, ap.worldY, 3.6);
                setSelection({ type: 'airport', id: ap.id });
              }
            }}
            onCancelPlot={() => setPlottingState(null)}
            getAirportLabel={(id) => {
              const ap = sim.geo.airports[id];
              return ap ? `${ap.nameRu} (${ap.iata})` : `#${id}`;
            }}
          />

          {/* Camera Zoom Controls (Bottom-Right) */}
          <div className="fixed bottom-4 right-4 z-10 flex items-center gap-1 p-1 rounded-lg bg-[#0B1523]/90 border border-slate-700/70 shadow-lg pointer-events-auto">
            <button
              type="button"
              aria-label="Приблизить карту"
              onClick={() => mapRef.current?.zoomBy(1.3)}
              className="p-2 rounded text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Отдалить карту"
              onClick={() => mapRef.current?.zoomBy(1 / 1.3)}
              className="p-2 rounded text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Сбросить камеру"
              onClick={() => mapRef.current?.resetCamera()}
              className="p-2 rounded text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <InspectorPanel
            sim={sim}
            selection={selection}
            money={hud.money}
            plottingFromAirportId={plottingState?.fromAirportId ?? null}
            onClose={() => setSelection(null)}
            onStartPlot={(airportId, modelId) => setPlottingState({ fromAirportId: airportId, modelId })}
            onUnlockCountry={handleUnlockCountry}
            onUpgradeAirport={handleUpgradeAirport}
            onUpgradePlane={handleUpgradePlane}
            onMaintainPlane={handleMaintainPlane}
            onAddPlaneToRoute={handleAddPlaneToRoute}
            onDeleteRoute={handleDeleteRoute}
            onSelectAirport={(airportId) => {
              const ap = sim.geo.airports[airportId];
              if (ap) {
                mapRef.current?.focusOnWorldPoint(ap.worldX, ap.worldY);
                setSelection({ type: 'airport', id: airportId });
              }
            }}
          />

          <ManagementModal
            tab={modalTab}
            hud={hud}
            cloudSaves={cloudSaves}
            cloudBusy={cloudBusy}
            saveStatusMsg={saveStatusMsg}
            onChangeTab={setModalTab}
            onClose={() => setModalTab(null)}
            onPurchaseMegaProject={handlePurchaseMegaProject}
            onSaveCloudSlot={(slotId, slotName) => void persistCloudSlot(slotId, slotName, false)}
            onLoadCloudSlot={(slotId) => void handleLoadCloudSlot(slotId)}
            onDeleteCloudSlot={(slotId) => void handleDeleteCloudSlot(slotId)}
            onDownloadBinaryFile={handleDownloadBinaryFile}
            onImportBinaryFile={handleImportBinaryFile}
          />

          <AdminPanelModal
            isOpen={adminOpen}
            isUnlocked={isAdminUnlocked}
            hud={hud}
            countries={adminCountries}
            onUnlockWithCode={(code) => {
              const ok = verifyAdminPasscode(code);
              if (ok) {
                setIsAdminUnlocked(true);
                soundFx.unlockCountry();
                showToast('Доступ администратора подтверждён.');
              } else {
                soundFx.alert();
              }
              return ok;
            }}
            onClose={() => setAdminOpen(false)}
            onSetMoney={(amount) => {
              sim.setAdminMoney(amount);
              soundFx.upgrade();
              showToast(`Бюджет установлен: ${formatMoney(amount)}`);
              syncHudNow();
            }}
            onSetDailyProfit={(targetProfit) => {
              sim.setAdminDailyProfit(targetProfit);
              soundFx.upgrade();
              showToast(`Прибыль / день установлена: ${formatMoney(targetProfit)}`);
              syncHudNow();
            }}
            onResetDailyProfit={() => {
              sim.resetAdminDailyProfit();
              soundFx.click();
              showToast('Админ-коррекция прибыли сброшена.');
              syncHudNow();
            }}
            onSetSpeed={(spd) => {
              sim.setGameSpeed(spd);
              syncHudNow();
            }}
            onUnlockCountry={(countryId) => {
              const res = sim.adminUnlockCountry(countryId);
              if (res.ok) {
                soundFx.unlockCountry();
                showToast('Страна открыта администратором!');
              } else {
                showToast(res.error ?? 'Ошибка открытия страны.', true);
              }
              syncHudNow();
            }}
          />
        </>
      )}

      {/* Action Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg border text-xs font-semibold shadow-xl ${
            toastMsg.isError
              ? 'bg-rose-950/95 border-rose-500 text-rose-100'
              : 'bg-[#0D2136]/95 border-sky-400 text-sky-100'
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      {/* Pause Modal */}
      {isAuthenticated && hud.screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Пауза"
            className="w-full max-w-sm rounded-lg bg-[#0B1523] border border-slate-700 p-6 shadow-2xl space-y-5"
          >
            <div>
              <div className="text-xs text-slate-400">
                {hud.dateLabel} · {formatMoney(hud.money)}
              </div>
              <h2 className="text-xl font-bold text-slate-50 mt-0.5">Игра на паузе</h2>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  sim.screen = 'playing';
                  syncHudNow();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                Продолжить
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void persistCloudSlot('autosave', 'Автосохранение', false)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#132238] hover:bg-[#1A2E4B] disabled:opacity-50 border border-sky-500/50 text-sky-200 font-semibold text-sm"
              >
                Сохранить в облако
              </button>
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#132238] hover:bg-[#1A2E4B] border border-slate-600 text-slate-100 font-semibold text-sm"
              >
                Панель администратора
              </button>
              <button
                type="button"
                onClick={() => handleStartGame(hud.scenario)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#132238] hover:bg-[#1A2E4B] border border-slate-600 text-slate-100 font-semibold text-sm"
              >
                Начать сценарий заново
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sim.gameDay > 0.2) {
                    void persistCloudSlot('autosave', 'Автосохранение', true);
                  }
                  sim.screen = 'title';
                  setSelection(null);
                  setPlottingState(null);
                  setModalTab(null);
                  setAdminOpen(false);
                  syncHudNow();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-transparent hover:bg-slate-800 border border-slate-700 text-slate-300 font-medium text-sm"
              >
                Выйти в главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {isAuthenticated && hud.screen === 'gameover' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Конец игры"
            className="w-full max-w-md rounded-lg bg-[#0B1523] border border-rose-500/60 p-6 shadow-2xl space-y-5"
          >
            <div>
              <div className="text-xs text-rose-400 font-semibold">Лицензия перевозчика отозвана</div>
              <h2 className="text-2xl font-bold text-slate-50 mt-0.5">Крах сети</h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                {hud.gameOverReason ?? 'Аэропорт не справился с пассажиропотоком.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
                <div className="text-slate-400">Перевезено</div>
                <div className="text-sm font-bold text-slate-100 font-mono-tabular mt-0.5">
                  {hud.totalPassengersServed.toLocaleString('ru-RU')}
                </div>
              </div>
              <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
                <div className="text-slate-400">Стран</div>
                <div className="text-sm font-bold text-sky-300 font-mono-tabular mt-0.5">
                  {hud.unlockedCountriesCount}
                </div>
              </div>
              <div className="p-2.5 rounded bg-[#111F33] border border-slate-800">
                <div className="text-slate-400">Рейсов</div>
                <div className="text-sm font-bold text-slate-100 font-mono-tabular mt-0.5">
                  {hud.activeRoutesCount}
                </div>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={() => handleStartGame(hud.scenario)}
                className="flex-1 py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                Попробовать снова
              </button>
              <button
                type="button"
                onClick={() => {
                  sim.screen = 'title';
                  syncHudNow();
                }}
                className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm"
              >
                В меню
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
