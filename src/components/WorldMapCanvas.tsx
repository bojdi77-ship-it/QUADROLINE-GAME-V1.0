import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { haversineKm } from '../game/economy';
import type { GameSimulation } from '../game/engine';
import type { AirplaneModelId, RouteEntity } from '../game/types';
import { findCountryAtWorldPoint, projectGeo, WORLD_HEIGHT, WORLD_WIDTH } from '../game/worldData';

export interface MapSelection {
  type: 'airport' | 'country';
  id: number;
}

export interface WorldMapHandle {
  focusOnWorldPoint: (wx: number, wy: number, targetZoom?: number) => void;
  zoomBy: (factor: number) => void;
  resetCamera: () => void;
  renderFrame: (now: number, rawDt: number) => void;
}

interface WorldMapCanvasProps {
  simRef: React.MutableRefObject<GameSimulation>;
  selection: MapSelection | null;
  plottingFromAirportId: number | null;
  onSelect: (sel: MapSelection | null) => void;
  onPlotTarget: (targetAirportId: number) => void;
  onCancelPlot: () => void;
}

interface CameraState {
  centerX: number;
  centerY: number;
  zoom: number;
  targetCenterX: number;
  targetCenterY: number;
  targetZoom: number;
}

interface ArrivalRipple {
  active: boolean;
  worldX: number;
  worldY: number;
  age: number;
  maxAge: number;
  isSupersonic: boolean;
}

const MAX_RIPPLES = 24;

export const WorldMapCanvas = forwardRef<WorldMapHandle, WorldMapCanvasProps>(
  function WorldMapCanvas({ simRef, selection, plottingFromAirportId, onSelect, onPlotTarget, onCancelPlot }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const propsRef = useRef({ selection, plottingFromAirportId, onSelect, onPlotTarget, onCancelPlot });
    propsRef.current = { selection, plottingFromAirportId, onSelect, onPlotTarget, onCancelPlot };

    // Focus initially on Europe & Independent Crimea
    const camRef = useRef<CameraState>({
      centerX: 1420,
      centerY: 325,
      zoom: 2.35,
      targetCenterX: 1420,
      targetCenterY: 325,
      targetZoom: 2.35,
    });

    const hoverRef = useRef<{
      worldX: number;
      worldY: number;
      airportId: number | null;
      countryId: number | null;
    }>({ worldX: 0, worldY: 0, airportId: null, countryId: null });

    const dragRef = useRef<{
      active: boolean;
      moved: boolean;
      startX: number;
      startY: number;
      camStartX: number;
      camStartY: number;
    }>({ active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 });

    const keysHeldRef = useRef<Set<string>>(new Set());

    // Fixed zero-GC ripple pool for landing arrival bursts
    const ripplesRef = useRef<ArrivalRipple[]>(
      Array.from({ length: MAX_RIPPLES }, () => ({
        active: false,
        worldX: 0,
        worldY: 0,
        age: 0,
        maxAge: 1.1,
        isSupersonic: false,
      }))
    );
    const rippleCursorRef = useRef(0);

    // Pre-build Path2D geometries + bake static locked ocean/continent base layer ONCE
    const { countryPaths, bakedLockedCanvas, bakedWorldCanvas } = useMemo(() => {
      const countries = simRef.current.geo.countries;
      const paths = countries.map((country) => {
        const path = new Path2D();
        for (const poly of country.polygons) {
          for (const ring of poly) {
            if (ring.length < 2) continue;
            path.moveTo(ring[0][0], ring[0][1]);
            for (let i = 1; i < ring.length; i++) {
              path.lineTo(ring[i][0], ring[i][1]);
            }
            path.closePath();
          }
        }
        return path;
      });

      const lockedCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      const worldCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (lockedCanvas && worldCanvas) {
        lockedCanvas.width = WORLD_WIDTH;
        lockedCanvas.height = WORLD_HEIGHT;
        worldCanvas.width = WORLD_WIDTH;
        worldCanvas.height = WORLD_HEIGHT;
        const octx = lockedCanvas.getContext('2d');
        if (octx) {
          // 1. Slightly lighter oceanic bathymetry gradient (clear marine blue)
          const bgGrad = octx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
          bgGrad.addColorStop(0, '#132D4A');
          bgGrad.addColorStop(0.45, '#193C60');
          bgGrad.addColorStop(0.78, '#163554');
          bgGrad.addColorStop(1, '#112942');
          octx.fillStyle = bgGrad;
          octx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

          const centerBloom = octx.createRadialGradient(1320, 460, 80, 1320, 460, 1080);
          centerBloom.addColorStop(0, 'rgba(56, 189, 248, 0.11)');
          centerBloom.addColorStop(0.6, 'rgba(14, 116, 144, 0.04)');
          centerBloom.addColorStop(1, 'rgba(15, 23, 42, 0)');
          octx.fillStyle = centerBloom;
          octx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

          // 2. Detailed dual-scale cartographic graticule (10° fine + 30° major)
          octx.strokeStyle = 'rgba(186, 230, 253, 0.045)';
          octx.lineWidth = 0.5;
          octx.beginPath();
          for (let lon = -180; lon <= 180; lon += 10) {
            const x = ((lon + 180) / 360) * WORLD_WIDTH;
            octx.moveTo(x, 0);
            octx.lineTo(x, WORLD_HEIGHT);
          }
          for (let lat = -80; lat <= 80; lat += 10) {
            const y = projectGeo(0, lat)[1];
            octx.moveTo(0, y);
            octx.lineTo(WORLD_WIDTH, y);
          }
          octx.stroke();

          octx.strokeStyle = 'rgba(186, 230, 253, 0.095)';
          octx.lineWidth = 0.7;
          octx.beginPath();
          for (let lon = -180; lon <= 180; lon += 30) {
            const x = ((lon + 180) / 360) * WORLD_WIDTH;
            octx.moveTo(x, 0);
            octx.lineTo(x, WORLD_HEIGHT);
          }
          for (let lat = -60; lat <= 60; lat += 30) {
            const y = projectGeo(0, lat)[1];
            octx.moveTo(0, y);
            octx.lineTo(WORLD_WIDTH, y);
          }
          octx.stroke();

          // Special latitudes: Tropics, Polar Circles & Equator
          octx.save();
          octx.setLineDash([5, 6]);
          octx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
          octx.lineWidth = 0.8;
          octx.beginPath();
          for (const lat of [-66.56, -23.44, 0, 23.44, 66.56]) {
            const y = projectGeo(0, lat)[1];
            octx.moveTo(0, y);
            octx.lineTo(WORLD_WIDTH, y);
          }
          octx.stroke();
          octx.restore();

          // Cartographic latitude labels in open ocean
          octx.save();
          octx.font = '600 8px "JetBrains Mono", monospace';
          octx.fillStyle = 'rgba(186, 230, 253, 0.34)';
          octx.textAlign = 'left';
          const degLabels: Array<[number, string]> = [
            [66.56, '66°N АРКТИКА'],
            [23.44, '23°N'],
            [0, '0° ЭКВАТОР'],
            [-23.44, '23°S'],
            [-66.56, '66°S АНТАРКТИКА'],
          ];
          for (const [lat, label] of degLabels) {
            const y = projectGeo(0, lat)[1];
            octx.fillText(label, 14, y - 3);
          }
          octx.restore();

          // 3. Continental shelf coastal contours baked ONCE in ocean water
          octx.save();
          octx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
          octx.lineWidth = 5.4;
          octx.lineJoin = 'round';
          for (let i = 0; i < paths.length; i++) {
            octx.stroke(paths[i]);
          }
          octx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
          octx.lineWidth = 2.0;
          for (let i = 0; i < paths.length; i++) {
            octx.stroke(paths[i]);
          }
          octx.restore();

          // 4. Flat solid terrain fills (light sand for regular continents, snow for Greenland & Antarctica; ZERO texture)
          octx.lineJoin = 'round';
          for (let i = 0; i < paths.length; i++) {
            const c = countries[i];
            if (c.isSnowy) {
              octx.fillStyle = '#DFECF6';
              octx.strokeStyle = 'rgba(71, 108, 142, 0.58)';
              octx.lineWidth = 0.68;
            } else {
              octx.fillStyle = '#D9C8A6';
              octx.strokeStyle = 'rgba(96, 78, 52, 0.48)';
              octx.lineWidth = 0.56;
            }
            octx.fill(paths[i]);
            octx.stroke(paths[i]);
          }
        }
      }

      return { countryPaths: paths, bakedLockedCanvas: lockedCanvas, bakedWorldCanvas: worldCanvas };
    }, [simRef]);

    const renderFnRef = useRef<((now: number, rawDt: number) => void) | null>(null);

    useImperativeHandle(ref, () => ({
      focusOnWorldPoint(wx: number, wy: number, targetZoom?: number) {
        camRef.current.targetCenterX = Math.max(0, Math.min(WORLD_WIDTH, wx));
        camRef.current.targetCenterY = Math.max(0, Math.min(WORLD_HEIGHT, wy));
        if (targetZoom !== undefined) {
          camRef.current.targetZoom = Math.max(0.48, Math.min(9.5, targetZoom));
        }
      },
      zoomBy(factor: number) {
        camRef.current.targetZoom = Math.max(0.48, Math.min(9.5, camRef.current.targetZoom * factor));
      },
      resetCamera() {
        camRef.current.targetCenterX = 1420;
        camRef.current.targetCenterY = 340;
        camRef.current.targetZoom = 2.25;
      },
      renderFrame(now: number, rawDt: number) {
        renderFnRef.current?.(now, rawDt);
      },
    }));

    const screenToWorld = (clientX: number, clientY: number): [number, number] => {
      const canvas = canvasRef.current;
      if (!canvas) return [0, 0];
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = camRef.current;
      const wx = (sx - rect.width / 2) / cam.zoom + cam.centerX;
      const wy = (sy - rect.height / 2) / cam.zoom + cam.centerY;
      return [wx, wy];
    };

    const findAirportNearWorld = (wx: number, wy: number): number | null => {
      const sim = simRef.current;
      const cam = camRef.current;
      const hitRadiusWorld = 13 / cam.zoom;
      let bestId: number | null = null;
      let bestDist = hitRadiusWorld;

      for (const ap of sim.geo.airports) {
        if (!sim.countries[ap.countryId].isUnlocked) continue;
        const d = Math.hypot(ap.worldX - wx, ap.worldY - wy);
        if (d < bestDist) {
          bestDist = d;
          bestId = ap.id;
        }
      }
      return bestId;
    };

    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        keysHeldRef.current.add(e.code);
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keysHeldRef.current.delete(e.code);
      };
      const onBlur = () => {
        keysHeldRef.current.clear();
        dragRef.current.active = false;
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      };
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let lastUnlockedSignature = '';
      const routeLookup = new Map<number, RouteEntity>();
      const routeSpeedTier = new Map<number, AirplaneModelId>();

      const rebuildUnlockedLayerIfChanged = () => {
        if (!bakedLockedCanvas || !bakedWorldCanvas) return;
        const sim = simRef.current;
        let sig = '';
        for (let i = 0; i < sim.countries.length; i++) {
          sig += sim.countries[i].isUnlocked ? '1' : '0';
        }
        if (sig === lastUnlockedSignature) return;
        lastUnlockedSignature = sig;

        const wctx = bakedWorldCanvas.getContext('2d');
        if (!wctx) return;
        wctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        wctx.drawImage(bakedLockedCanvas, 0, 0);

        const countries = sim.geo.countries;
        for (let i = 0; i < countries.length; i++) {
          const c = countries[i];
          const rt = sim.countries[i];
          if (!rt.isUnlocked && !c.isCrimea) continue;
          const path = countryPaths[i];
          if (c.isSnowy) {
            wctx.fillStyle = rt.isUnlocked ? '#F6FAFF' : '#DFECF6';
          } else if (c.isCrimea) {
            wctx.fillStyle = rt.isUnlocked ? '#F4E4BC' : '#DFCFA9';
          } else {
            wctx.fillStyle = '#EFE1C0';
          }
          wctx.fill(path);

          if (rt.isUnlocked) {
            wctx.lineWidth = c.isCrimea ? 1.9 : 1.05;
            wctx.strokeStyle = c.isCrimea
              ? 'rgba(13, 148, 136, 0.35)'
              : c.isSnowy
                ? 'rgba(2, 132, 199, 0.28)'
                : 'rgba(14, 116, 144, 0.22)';
            wctx.stroke(path);
          }

          wctx.lineWidth = c.isCrimea ? 0.95 : 0.62;
          wctx.strokeStyle = c.isCrimea
            ? '#0F766E'
            : c.isSnowy
              ? '#0284C7'
              : 'rgba(68, 53, 33, 0.72)';
          wctx.stroke(path);
        }
      };

      const resizeCanvas = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const tw = Math.max(1, Math.round(w * dpr));
        const th = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
      };

      const ro = new ResizeObserver(resizeCanvas);
      ro.observe(canvas);
      resizeCanvas();

      const renderFrame = (now: number, rawDt: number) => {
        const dt = Math.min(0.05, Math.max(0.001, rawDt));

        const sim = simRef.current;
        const cam = camRef.current;

        rebuildUnlockedLayerIfChanged();

        // Ambient camera pan on Title screen
        if (sim.screen === 'title') {
          const t = now * 0.00018;
          cam.targetCenterX = 1390 + Math.sin(t) * 140;
          cam.targetCenterY = 335 + Math.cos(t * 0.7) * 45;
          cam.targetZoom = 2.05;
        } else {
          const panSpeed = (460 / cam.zoom) * rawDt;
          const keys = keysHeldRef.current;
          if (keys.has('KeyW') || keys.has('ArrowUp')) cam.targetCenterY -= panSpeed;
          if (keys.has('KeyS') || keys.has('ArrowDown')) cam.targetCenterY += panSpeed;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) cam.targetCenterX -= panSpeed;
          if (keys.has('KeyD') || keys.has('ArrowRight')) cam.targetCenterX += panSpeed;
          cam.targetCenterX = Math.max(0, Math.min(WORLD_WIDTH, cam.targetCenterX));
          cam.targetCenterY = Math.max(0, Math.min(WORLD_HEIGHT, cam.targetCenterY));
        }

        // Smooth camera damping with clean convergence snap
        const damp = 1 - Math.exp(-12 * dt);
        const dxCam = cam.targetCenterX - cam.centerX;
        const dyCam = cam.targetCenterY - cam.centerY;
        const dzCam = cam.targetZoom - cam.zoom;
        cam.centerX = Math.abs(dxCam) < 0.04 ? cam.targetCenterX : cam.centerX + dxCam * damp;
        cam.centerY = Math.abs(dyCam) < 0.04 ? cam.targetCenterY : cam.centerY + dyCam * damp;
        cam.zoom = Math.abs(dzCam) < 0.0005 ? cam.targetZoom : cam.zoom + dzCam * damp;

        // Consume queued arrival VFX pulses into zero-GC ring buffer
        if (sim.pendingArrivalVfx.length > 0) {
          const pool = ripplesRef.current;
          for (let i = 0; i < sim.pendingArrivalVfx.length; i++) {
            const ev = sim.pendingArrivalVfx[i];
            const slot = pool[rippleCursorRef.current];
            rippleCursorRef.current = (rippleCursorRef.current + 1) % MAX_RIPPLES;
            slot.active = true;
            slot.worldX = ev.worldX;
            slot.worldY = ev.worldY;
            slot.age = 0;
            slot.maxAge = ev.isSupersonic ? 1.35 : 0.95;
            slot.isSupersonic = ev.isSupersonic;
          }
          sim.pendingArrivalVfx.length = 0;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const cssW = canvas.width / dpr;
        const cssH = canvas.height / dpr;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 1. Lighter ocean background
        ctx.fillStyle = '#142E49';
        ctx.fillRect(0, 0, cssW, cssH);

        ctx.save();
        ctx.translate(cssW / 2, cssH / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.centerX, -cam.centerY);

        // 2. Blit ONLY visible slice of pre-baked world + unlocked countries (<0.8ms)
        if (bakedWorldCanvas) {
          const halfW = cssW / (2 * cam.zoom);
          const halfH = cssH / (2 * cam.zoom);
          const sx = Math.max(0, cam.centerX - halfW);
          const sy = Math.max(0, cam.centerY - halfH);
          const ex = Math.min(WORLD_WIDTH, cam.centerX + halfW);
          const ey = Math.min(WORLD_HEIGHT, cam.centerY + halfH);
          const sw = ex - sx;
          const sh = ey - sy;
          if (sw > 0 && sh > 0) {
            ctx.drawImage(bakedWorldCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
          }
        }

        // 3. Highlight ONLY hovered or selected country (max 1-2 paths, zero loop over all countries)
        const activeSelection = propsRef.current.selection;
        const hoverCountryId = hoverRef.current.airportId === null ? hoverRef.current.countryId : null;
        const selectedCountryId = activeSelection?.type === 'country' ? activeSelection.id : null;

        if (hoverCountryId !== null && hoverCountryId !== selectedCountryId) {
          const path = countryPaths[hoverCountryId];
          const rt = sim.countries[hoverCountryId];
          if (path && rt) {
            ctx.fillStyle = rt.isUnlocked ? 'rgba(2, 132, 199, 0.16)' : 'rgba(15, 23, 42, 0.10)';
            ctx.fill(path);
            ctx.lineWidth = 1.2 / cam.zoom;
            ctx.strokeStyle = 'rgba(3, 105, 161, 0.8)';
            ctx.stroke(path);
          }
        }
        if (selectedCountryId !== null) {
          const path = countryPaths[selectedCountryId];
          const c = sim.geo.countries[selectedCountryId];
          if (path && c) {
            ctx.fillStyle = c.isCrimea ? 'rgba(13, 148, 136, 0.20)' : 'rgba(2, 132, 199, 0.20)';
            ctx.fill(path);
            ctx.lineWidth = 1.65 / cam.zoom;
            ctx.strokeStyle = c.isCrimea ? '#0F766E' : '#0284C7';
            ctx.stroke(path);
          }
        }

        // 3.5. Country names rendered directly on each country's landmass territory (high-contrast atlas ink)
        const viewHalfW = cssW / (2 * cam.zoom) + 90 / cam.zoom;
        const viewHalfH = cssH / (2 * cam.zoom) + 40 / cam.zoom;
        const viewMinX = cam.centerX - viewHalfW;
        const viewMaxX = cam.centerX + viewHalfW;
        const viewMinY = cam.centerY - viewHalfH;
        const viewMaxY = cam.centerY + viewHalfH;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < sim.geo.countries.length; i++) {
          const c = sim.geo.countries[i];
          if (c.labelSpan < 3.5 && cam.zoom < 4.5) continue;
          const [lx, ly] = c.labelPos;
          if (lx < viewMinX || lx > viewMaxX || ly < viewMinY || ly > viewMaxY) continue;

          const idealWorldFont = Math.max(
            2.1,
            Math.min(18.0, (c.labelSpan * 0.175) / Math.max(1.0, Math.sqrt(c.mapLabel.length * 0.22)))
          );
          const screenPx = Math.min(22, idealWorldFont * cam.zoom);
          if (screenPx < 7.4) continue;

          const worldFont = screenPx / cam.zoom;
          const rt = sim.countries[i];
          const isFocus = i === hoverCountryId || i === selectedCountryId;
          const labelUpper = c.mapLabel.toUpperCase();

          ctx.font = `${rt?.isUnlocked || isFocus ? 700 : 600} ${worldFont}px Manrope, sans-serif`;
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.lineWidth = Math.max(0.8, screenPx * 0.11) / cam.zoom;
          ctx.strokeStyle = c.isSnowy ? 'rgba(246, 250, 255, 0.78)' : 'rgba(239, 225, 192, 0.72)';
          ctx.strokeText(labelUpper, lx, ly);

          if (c.isCrimea) {
            ctx.fillStyle = rt?.isUnlocked
              ? 'rgba(13, 94, 86, 0.96)'
              : isFocus
                ? 'rgba(15, 118, 110, 0.92)'
                : 'rgba(17, 94, 89, 0.80)';
          } else if (c.isSnowy) {
            ctx.fillStyle = rt?.isUnlocked || isFocus
              ? 'rgba(12, 74, 110, 0.92)'
              : 'rgba(40, 74, 108, 0.78)';
          } else if (isFocus) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
          } else if (rt?.isUnlocked) {
            ctx.fillStyle = 'rgba(24, 34, 48, 0.88)';
          } else {
            ctx.fillStyle = 'rgba(54, 43, 28, 0.68)';
          }
          ctx.fillText(labelUpper, lx, ly);
        }
        ctx.restore();

        // 4. Random Events No-Fly Zones (pulsing hazard radar rings)
        const hazardPulse = 0.5 + 0.5 * Math.sin(now * 0.004);
        for (const ev of sim.activeEvents) {
          if (!ev.noFlyZone) continue;
          const z = ev.noFlyZone;
          ctx.save();
          ctx.beginPath();
          ctx.arc(z.worldX, z.worldY, z.radiusWorld, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(244, 63, 94, ${0.1 + hazardPulse * 0.07})`;
          ctx.fill();
          ctx.setLineDash([7 / cam.zoom, 4 / cam.zoom]);
          ctx.lineDashOffset = -(now * 0.015) / cam.zoom;
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.82)';
          ctx.lineWidth = 1.6 / cam.zoom;
          ctx.stroke();
          ctx.restore();
        }

        // 5. Title Screen Ambient Flights OR Gameplay Network
        if (sim.screen === 'title') {
          for (const af of sim.ambientFlights) {
            const { cx, cy } = getArcControlPoint(af.ax, af.ay, af.bx, af.by);
            ctx.beginPath();
            ctx.moveTo(af.ax, af.ay);
            ctx.quadraticCurveTo(cx, cy, af.bx, af.by);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
            ctx.lineWidth = 2.6 / cam.zoom;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(2, 132, 199, 0.55)';
            ctx.lineWidth = 1.2 / cam.zoom;
            ctx.stroke();

            const pt = evalQuadBezier(af.ax, af.ay, cx, cy, af.bx, af.by, af.progress);
            const tan = evalQuadBezierTangent(af.ax, af.ay, cx, cy, af.bx, af.by, af.progress);
            const prevT = Math.max(0, af.progress - 0.14);
            const prevPt = evalQuadBezier(af.ax, af.ay, cx, cy, af.bx, af.by, prevT);
            drawContrailWake(ctx, prevPt.x, prevPt.y, pt.x, pt.y, 1.3 / cam.zoom, 'rgba(248, 250, 252, 0.52)');
            drawAirplaneGlyph(
              ctx,
              pt.x,
              pt.y,
              Math.atan2(tan.y, tan.x),
              5.8 / cam.zoom,
              '#F8FAFC',
              'regional',
              '#0F172A',
              0.8 / cam.zoom
            );
          }
        } else {
          // Prepare zero-GC route & plane tier lookup
          routeLookup.clear();
          routeSpeedTier.clear();
          for (let i = 0; i < sim.routes.length; i++) {
            const r = sim.routes[i];
            routeLookup.set(r.id, r);
          }
          for (let i = 0; i < sim.airplanes.length; i++) {
            const p = sim.airplanes[i];
            if (p.modelId === 'supersonic') {
              routeSpeedTier.set(p.routeId, 'supersonic');
            } else if (!routeSpeedTier.has(p.routeId)) {
              routeSpeedTier.set(p.routeId, p.modelId);
            }
          }

          // Draw active routes with two-pass glow
          for (let i = 0; i < sim.routes.length; i++) {
            const route = sim.routes[i];
            const a = sim.geo.airports[route.airportA];
            const b = sim.geo.airports[route.airportB];
            const { cx, cy } = getArcControlPoint(a.worldX, a.worldY, b.worldX, b.worldY);

            const isHighlighted =
              activeSelection?.type === 'airport' &&
              (activeSelection.id === route.airportA || activeSelection.id === route.airportB);
            const isSupersonicRoute = routeSpeedTier.get(route.id) === 'supersonic';

            ctx.beginPath();
            ctx.moveTo(a.worldX, a.worldY);
            ctx.quadraticCurveTo(cx, cy, b.worldX, b.worldY);

            // Outer dark contrast casing (ensures crisp legibility over sand, snow & ocean)
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
            ctx.lineWidth = (isHighlighted ? 4.2 : 2.8) / cam.zoom;
            ctx.stroke();

            // Inner vivid corridor line
            if (route.blockedByEvent) {
              ctx.setLineDash([5 / cam.zoom, 4 / cam.zoom]);
              ctx.lineDashOffset = -(now * 0.012) / cam.zoom;
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.92)';
            } else if (isSupersonicRoute) {
              ctx.strokeStyle = isHighlighted ? '#FBBF24' : '#EA580C';
            } else {
              ctx.strokeStyle = isHighlighted ? '#38BDF8' : '#0284C7';
            }
            ctx.lineWidth = (isHighlighted ? 2.1 : 1.4) / cam.zoom;
            ctx.stroke();

            // Subtle directional flow pulse on highlighted corridors
            if (isHighlighted && !route.blockedByEvent) {
              ctx.setLineDash([4 / cam.zoom, 10 / cam.zoom]);
              ctx.lineDashOffset = -(now * 0.025) / cam.zoom;
              ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
              ctx.lineWidth = 1.4 / cam.zoom;
              ctx.stroke();
            }
            ctx.setLineDash([]);
          }

          // Route plotting preview arc + live distance readout
          const plotFromId = propsRef.current.plottingFromAirportId;
          if (plotFromId !== null) {
            const fromAp = sim.geo.airports[plotFromId];
            if (fromAp) {
              const targetId = hoverRef.current.airportId;
              const toAp = targetId !== null && targetId !== plotFromId ? sim.geo.airports[targetId] : null;
              const tx = toAp ? toAp.worldX : hoverRef.current.worldX;
              const ty = toAp ? toAp.worldY : hoverRef.current.worldY;
              const { cx, cy } = getArcControlPoint(fromAp.worldX, fromAp.worldY, tx, ty);

              ctx.beginPath();
              ctx.moveTo(fromAp.worldX, fromAp.worldY);
              ctx.quadraticCurveTo(cx, cy, tx, ty);
              ctx.setLineDash([6 / cam.zoom, 4 / cam.zoom]);
              ctx.lineDashOffset = -(now * 0.02) / cam.zoom;
              ctx.strokeStyle = toAp ? '#10B981' : '#F59E0B';
              ctx.lineWidth = 2.0 / cam.zoom;
              ctx.stroke();
              ctx.setLineDash([]);

              if (toAp) {
                const distKm = Math.round(haversineKm(fromAp.lat, fromAp.lon, toAp.lat, toAp.lon));
                const mid = evalQuadBezier(fromAp.worldX, fromAp.worldY, cx, cy, tx, ty, 0.5);
                ctx.font = `700 ${9.5 / cam.zoom}px JetBrains Mono, monospace`;
                ctx.textAlign = 'center';
                ctx.lineWidth = 2.5 / cam.zoom;
                ctx.strokeStyle = 'rgba(7, 16, 28, 0.92)';
                ctx.strokeText(`${distKm} км`, mid.x, mid.y - 6 / cam.zoom);
                ctx.fillStyle = '#34D399';
                ctx.fillText(`${distKm} км`, mid.x, mid.y - 6 / cam.zoom);
              }
            }
          }

          // Arrival ripple rings (fading radial shockwaves when planes land)
          const ripples = ripplesRef.current;
          for (let i = 0; i < MAX_RIPPLES; i++) {
            const rp = ripples[i];
            if (!rp.active) continue;
            rp.age += rawDt;
            if (rp.age >= rp.maxAge) {
              rp.active = false;
              continue;
            }
            const progress = rp.age / rp.maxAge;
            const alpha = (1 - progress) * 0.65;
            const radius = (4 + progress * 16) / cam.zoom;
            ctx.beginPath();
            ctx.arc(rp.worldX, rp.worldY, radius, 0, Math.PI * 2);
            ctx.strokeStyle = rp.isSupersonic
              ? `rgba(251, 191, 36, ${alpha})`
              : `rgba(52, 211, 153, ${alpha})`;
            ctx.lineWidth = 1.4 / cam.zoom;
            ctx.stroke();
          }

          // Draw Airplanes with contrails, shadows & class silhouettes
          for (let i = 0; i < sim.airplanes.length; i++) {
            const plane = sim.airplanes[i];
            const route = routeLookup.get(plane.routeId);
            if (!route) continue;
            const a = sim.geo.airports[route.airportA];
            const b = sim.geo.airports[route.airportB];
            const p0x = plane.direction === 0 ? a.worldX : b.worldX;
            const p0y = plane.direction === 0 ? a.worldY : b.worldY;
            const p1x = plane.direction === 0 ? b.worldX : a.worldX;
            const p1y = plane.direction === 0 ? b.worldY : a.worldY;

            const { cx, cy } = getArcControlPoint(a.worldX, a.worldY, b.worldX, b.worldY);
            const t = plane.status === 'en_route' ? plane.progress : 0.02;
            const pt = evalQuadBezier(p0x, p0y, cx, cy, p1x, p1y, t);
            const tan = evalQuadBezierTangent(p0x, p0y, cx, cy, p1x, p1y, t);
            const angle = Math.atan2(tan.y, tan.x);

            const isSupersonic = plane.modelId === 'supersonic';
            const sizeScale =
              plane.modelId === 'superjumbo'
                ? 8.8
                : plane.modelId === 'widebody' || plane.modelId === 'ulr'
                  ? 7.8
                  : isSupersonic
                    ? 7.6
                    : plane.modelId === 'midhaul'
                      ? 7.0
                      : plane.modelId === 'narrowbody'
                        ? 6.4
                        : plane.modelId === 'regional' || plane.modelId === 'ssj100'
                          ? 5.8
                          : plane.modelId === 'bizjet'
                            ? 5.5
                            : plane.modelId === 'turboprop'
                              ? 5.2
                              : 4.8;
            const size = sizeScale / cam.zoom;

            if (plane.status === 'en_route' && t > 0.04) {
              const wakeT = Math.max(0, t - (isSupersonic ? 0.18 : 0.12));
              const wakePt = evalQuadBezier(p0x, p0y, cx, cy, p1x, p1y, wakeT);
              drawContrailWake(
                ctx,
                wakePt.x,
                wakePt.y,
                pt.x,
                pt.y,
                (isSupersonic ? 1.8 : 1.2) / cam.zoom,
                isSupersonic ? 'rgba(245, 158, 11, 0.55)' : 'rgba(248, 250, 252, 0.45)'
              );
            }

            // Ground shadow
            drawAirplaneGlyph(
              ctx,
              pt.x + 2.4 / cam.zoom,
              pt.y + 3.0 / cam.zoom,
              angle,
              size,
              'rgba(15, 23, 42, 0.35)',
              plane.modelId
            );

            // Aircraft fuselage silhouette with crisp outline for contrast over sand & snow
            const bodyColor = isSupersonic
              ? '#F59E0B'
              : plane.modelId === 'superjumbo'
                ? '#38BDF8'
                : plane.modelId === 'bizjet'
                  ? '#A78BFA'
                  : plane.status === 'en_route'
                    ? '#F8FAFC'
                    : '#94A3B8';
            drawAirplaneGlyph(ctx, pt.x, pt.y, angle, size, bodyColor, plane.modelId, '#0F172A', 0.85 / cam.zoom);

            if (cam.zoom >= 2.2 && plane.onboardCount > 0) {
              ctx.font = `600 ${7.8 / cam.zoom}px JetBrains Mono, monospace`;
              ctx.textAlign = 'center';
              ctx.lineWidth = 2.2 / cam.zoom;
              ctx.strokeStyle = 'rgba(7, 16, 28, 0.9)';
              ctx.strokeText(`${plane.onboardCount}`, pt.x, pt.y - 8.5 / cam.zoom);
              ctx.fillStyle = isSupersonic ? '#FDE68A' : 'rgba(248, 250, 252, 0.96)';
              ctx.fillText(`${plane.onboardCount}`, pt.x, pt.y - 8.5 / cam.zoom);
            }
          }

          // Draw Airports in unlocked countries with live radial capacity gauges
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.007);
          const radarAngle = (now * 0.0018) % (Math.PI * 2);

          for (let i = 0; i < sim.geo.airports.length; i++) {
            const apStat = sim.geo.airports[i];
            if (!sim.countries[apStat.countryId].isUnlocked) continue;
            const apRt = sim.airports[apStat.id];
            const isSelected = activeSelection?.type === 'airport' && activeSelection.id === apStat.id;
            const isHovered = hoverRef.current.airportId === apStat.id;
            const isPlotSource = propsRef.current.plottingFromAirportId === apStat.id;

            const ratio = apRt.maxCapacity > 0 ? apRt.totalWaiting / apRt.maxCapacity : 0;
            const overloaded = ratio > 1;
            const ringColor = apRt.isClosed
              ? '#F43F5E'
              : overloaded
                ? '#F43F5E'
                : ratio > 0.72
                  ? '#F59E0B'
                  : '#10B981';

            const baseR = (apStat.hubRole === 'capital' ? 5.2 : 4.1) / cam.zoom;

            if (overloaded) {
              ctx.beginPath();
              ctx.arc(apStat.worldX, apStat.worldY, baseR * (2.25 + pulse * 0.85), 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + pulse * 0.45})`;
              ctx.lineWidth = 1.6 / cam.zoom;
              ctx.stroke();
            }

            // Upgraded hub radar ring
            if (apRt.level >= 2 || isSelected) {
              ctx.beginPath();
              ctx.arc(
                apStat.worldX,
                apStat.worldY,
                baseR * 1.9,
                radarAngle,
                radarAngle + Math.PI * 0.7
              );
              ctx.strokeStyle = isSelected ? 'rgba(56, 189, 248, 0.8)' : 'rgba(56, 189, 248, 0.35)';
              ctx.lineWidth = 1.2 / cam.zoom;
              ctx.stroke();
            }

            if (isSelected || isHovered || isPlotSource) {
              ctx.beginPath();
              ctx.arc(apStat.worldX, apStat.worldY, baseR * 2.3, 0, Math.PI * 2);
              ctx.strokeStyle = isPlotSource ? '#10B981' : '#38BDF8';
              ctx.lineWidth = 1.5 / cam.zoom;
              ctx.stroke();
            }

            // Airport backing core
            ctx.beginPath();
            ctx.arc(apStat.worldX, apStat.worldY, baseR, 0, Math.PI * 2);
            ctx.fillStyle = '#091320';
            ctx.fill();

            // Subtle empty gauge track
            ctx.lineWidth = 1.8 / cam.zoom;
            ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
            ctx.stroke();

            // Radial fill capacity arc (-90deg clockwise)
            const fillAngle = Math.max(0.18, Math.min(1, ratio)) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(apStat.worldX, apStat.worldY, baseR, -Math.PI / 2, -Math.PI / 2 + fillAngle);
            ctx.lineWidth = 2.1 / cam.zoom;
            ctx.strokeStyle = ringColor;
            ctx.stroke();

            // Center beacon dot
            ctx.beginPath();
            ctx.arc(apStat.worldX, apStat.worldY, baseR * 0.36, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#38BDF8' : ringColor;
            ctx.fill();

            // IATA + waiting count label
            const showLabel =
              isSelected ||
              isHovered ||
              overloaded ||
              (apStat.hubRole !== 'regional' && cam.zoom >= 1.35) ||
              cam.zoom >= 3.2;
            if (showLabel) {
              ctx.font = `700 ${9.2 / cam.zoom}px JetBrains Mono, monospace`;
              ctx.textAlign = 'left';
              const label = apRt.totalWaiting > 0 ? `${apStat.iata} ${apRt.totalWaiting}` : apStat.iata;
              const lx = apStat.worldX + baseR + 3.2 / cam.zoom;
              const ly = apStat.worldY + 3 / cam.zoom;
              ctx.lineWidth = 2.6 / cam.zoom;
              ctx.strokeStyle = 'rgba(7, 16, 28, 0.92)';
              ctx.strokeText(label, lx, ly);
              ctx.fillStyle = overloaded ? '#FDA4AF' : isSelected ? '#7DD3FC' : '#E2E8F0';
              ctx.fillText(label, lx, ly);
            }
          }
        }

        ctx.restore();
      };

      renderFnRef.current = renderFrame;
      // Draw initial frame synchronously
      renderFrame(performance.now(), 0.016);
      return () => {
        renderFnRef.current = null;
        ro.disconnect();
      };
    }, [countryPaths, bakedLockedCanvas, bakedWorldCanvas, simRef]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (simRef.current.screen !== 'playing') return;
      if (e.button === 2) {
        if (propsRef.current.plottingFromAirportId !== null) {
          propsRef.current.onCancelPlot();
        }
        return;
      }
      if (e.button !== 0) return;

      dragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        camStartX: camRef.current.targetCenterX,
        camStartY: camRef.current.targetCenterY,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 4) {
          dragRef.current.moved = true;
        }
        if (dragRef.current.moved) {
          const cam = camRef.current;
          cam.targetCenterX = Math.max(0, Math.min(WORLD_WIDTH, dragRef.current.camStartX - dx / cam.zoom));
          cam.targetCenterY = Math.max(0, Math.min(WORLD_HEIGHT, dragRef.current.camStartY - dy / cam.zoom));
        }
      }

      if (simRef.current.screen !== 'playing') return;
      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      hoverRef.current.worldX = wx;
      hoverRef.current.worldY = wy;
      hoverRef.current.airportId = findAirportNearWorld(wx, wy);
      if (hoverRef.current.airportId === null) {
        const c = findCountryAtWorldPoint(simRef.current.geo, wx, wy);
        hoverRef.current.countryId = c ? c.numericId : null;
      } else {
        hoverRef.current.countryId = null;
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!dragRef.current.active) return;
      const wasDrag = dragRef.current.moved;
      dragRef.current.active = false;
      if (wasDrag || e.button !== 0 || simRef.current.screen !== 'playing') return;

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const airportId = findAirportNearWorld(wx, wy);

      if (propsRef.current.plottingFromAirportId !== null) {
        if (airportId !== null && airportId !== propsRef.current.plottingFromAirportId) {
          propsRef.current.onPlotTarget(airportId);
        } else if (airportId === null) {
          propsRef.current.onCancelPlot();
        }
        return;
      }

      if (airportId !== null) {
        propsRef.current.onSelect({ type: 'airport', id: airportId });
        return;
      }

      const country = findCountryAtWorldPoint(simRef.current.geo, wx, wy);
      if (country) {
        propsRef.current.onSelect({ type: 'country', id: country.numericId });
      } else {
        propsRef.current.onSelect(null);
      }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      if (simRef.current.screen !== 'playing') return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const cam = camRef.current;
      const beforeX = (sx - rect.width / 2) / cam.targetZoom + cam.targetCenterX;
      const beforeY = (sy - rect.height / 2) / cam.targetZoom + cam.targetCenterY;

      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const nextZoom = Math.max(0.48, Math.min(9.5, cam.targetZoom * factor));

      cam.targetZoom = nextZoom;
      cam.targetCenterX = Math.max(0, Math.min(WORLD_WIDTH, beforeX - (sx - rect.width / 2) / nextZoom));
      cam.targetCenterY = Math.max(0, Math.min(WORLD_HEIGHT, beforeY - (sy - rect.height / 2) / nextZoom));
    };

    return (
      <canvas
        ref={canvasRef}
        data-testid="map-canvas"
        aria-label="Интерактивная карта мира 2013 года"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className="block h-full w-full cursor-grab active:cursor-grabbing select-none"
      />
    );
  }
);

function getArcControlPoint(ax: number, ay: number, bx: number, by: number): { cx: number; cy: number } {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { cx: mx, cy: my };
  const offset = Math.min(75, dist * 0.14);
  const nx = -dy / dist;
  const ny = dx / dist;
  return { cx: mx + nx * offset, cy: my + ny * offset };
}

function evalQuadBezier(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * ax + 2 * u * t * cx + t * t * bx,
    y: u * u * ay + 2 * u * t * cy + t * t * by,
  };
}

function evalQuadBezierTangent(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: 2 * u * (cx - ax) + 2 * t * (bx - cx),
    y: 2 * u * (cy - ay) + 2 * t * (by - cy),
  };
}

function drawContrailWake(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  color: string
): void {
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, 'rgba(248, 250, 252, 0)');
  grad.addColorStop(1, color);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = grad;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawAirplaneGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  color: string,
  modelId: AirplaneModelId,
  outlineColor?: string,
  outlineWidth?: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();

  if (modelId === 'supersonic') {
    // Sleek delta-wing SST-20 silhouette
    ctx.moveTo(size * 1.25, 0);
    ctx.lineTo(-size * 0.65, -size * 0.82);
    ctx.lineTo(-size * 0.52, -size * 0.2);
    ctx.lineTo(-size * 0.9, -size * 0.16);
    ctx.lineTo(-size * 0.9, size * 0.16);
    ctx.lineTo(-size * 0.52, size * 0.2);
    ctx.lineTo(-size * 0.65, size * 0.82);
  } else if (modelId === 'turboprop' || modelId === 'commuter') {
    // Straight high-aspect wing for ATR-72 / DHC-6 Twin Otter
    ctx.moveTo(size * 0.95, 0);
    ctx.lineTo(size * 0.15, -size * 0.14);
    ctx.lineTo(-size * 0.08, -size * 0.95);
    ctx.lineTo(-size * 0.28, -size * 0.95);
    ctx.lineTo(-size * 0.2, -size * 0.14);
    ctx.lineTo(-size * 0.78, -size * 0.42);
    ctx.lineTo(-size * 0.72, 0);
    ctx.lineTo(-size * 0.78, size * 0.42);
    ctx.lineTo(-size * 0.2, size * 0.14);
    ctx.lineTo(-size * 0.28, size * 0.95);
    ctx.lineTo(-size * 0.08, size * 0.95);
    ctx.lineTo(size * 0.15, size * 0.14);
  } else if (modelId === 'superjumbo') {
    // Broad double-deck wide-wing A380 silhouette
    ctx.moveTo(size * 1.05, 0);
    ctx.lineTo(size * 0.35, -size * 0.2);
    ctx.lineTo(-size * 0.32, -size * 1.05);
    ctx.lineTo(-size * 0.58, -size * 0.95);
    ctx.lineTo(-size * 0.2, -size * 0.22);
    ctx.lineTo(-size * 0.88, -size * 0.48);
    ctx.lineTo(-size * 0.74, 0);
    ctx.lineTo(-size * 0.88, size * 0.48);
    ctx.lineTo(-size * 0.2, size * 0.22);
    ctx.lineTo(-size * 0.58, size * 0.95);
    ctx.lineTo(-size * 0.32, size * 1.05);
    ctx.lineTo(size * 0.35, size * 0.2);
  } else if (modelId === 'bizjet') {
    // Sleek sharply-swept G650 business jet
    ctx.moveTo(size * 1.18, 0);
    ctx.lineTo(size * 0.1, -size * 0.11);
    ctx.lineTo(-size * 0.48, -size * 0.85);
    ctx.lineTo(-size * 0.62, -size * 0.78);
    ctx.lineTo(-size * 0.25, -size * 0.11);
    ctx.lineTo(-size * 0.85, -size * 0.38);
    ctx.lineTo(-size * 0.74, 0);
    ctx.lineTo(-size * 0.85, size * 0.38);
    ctx.lineTo(-size * 0.25, size * 0.11);
    ctx.lineTo(-size * 0.62, size * 0.78);
    ctx.lineTo(-size * 0.48, size * 0.85);
    ctx.lineTo(size * 0.1, size * 0.11);
  } else {
    // Swept jet airliner silhouette
    ctx.moveTo(size * 1.05, 0);
    ctx.lineTo(size * 0.22, -size * 0.16);
    ctx.lineTo(-size * 0.35, -size * 0.92);
    ctx.lineTo(-size * 0.52, -size * 0.85);
    ctx.lineTo(-size * 0.22, -size * 0.16);
    ctx.lineTo(-size * 0.82, -size * 0.42);
    ctx.lineTo(-size * 0.68, 0);
    ctx.lineTo(-size * 0.82, size * 0.42);
    ctx.lineTo(-size * 0.22, size * 0.16);
    ctx.lineTo(-size * 0.52, size * 0.85);
    ctx.lineTo(-size * 0.35, size * 0.92);
    ctx.lineTo(size * 0.22, size * 0.16);
  }

  ctx.closePath();
  ctx.fill();
  if (outlineColor && outlineWidth) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineWidth;
    ctx.stroke();
  }
  ctx.restore();
}
