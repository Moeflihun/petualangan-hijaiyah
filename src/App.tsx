import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  Home,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { MakhrojIcon } from './components/MakhrojVisuals';
import { QuizCardModal } from './components/QuizCardModal';
import { StageSelectModal } from './components/StageSelectModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import { GameEngine, GraphicsQuality, HudSnapshot, LEVEL_METAS } from './game/GameEngine';
import { getStageLetter, MAKHROJ_META } from './game/hijaiyahData';
import { isLevelUnlocked } from './game/levels';

const GFX_LABEL: Record<GraphicsQuality, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
};

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  levelId: 1,
  levelShortTag: LEVEL_METAS[0].shortTag,
  stageIndex: 0,
  targetLetter: getStageLetter(1, 0),
  dinoCount: 2,
  relocateSeconds: 20,
  inCaveName: null,
  quizQuestions: [],
  stars: 0,
  completedByLevel: { 1: [], 2: [], 3: [] },
  isChased: false,
  inSafeZone: true,
  inBush: false,
  isSneaking: false,
  isTickled: false,
  boostEnergy: 1,
  muted: false,
  toast: null,
  wrongHintPulse: 0,
  motionBlur: 0,
  graphicsQuality: 'medium',
};

async function enterFullscreenAndLandscape(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Graceful fallback
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Graceful fallback on Safari iOS / desktop
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [boostPressed, setBoostPressed] = useState(false);
  const [sneakPressed, setSneakPressed] = useState(false);
  const [showStagePicker, setShowStagePicker] = useState(false);
  const [showGfxMenu, setShowGfxMenu] = useState(false);
  const [pickerLevelId, setPickerLevelId] = useState(1);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el, (snap) => setHud(snap));
    engineRef.current = engine;

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartClick = () => {
    void enterFullscreenAndLandscape();
    engineRef.current?.startCurrentStage();
  };

  const openStagePicker = (lid = hud.levelId) => {
    setPickerLevelId(lid);
    setShowStagePicker(true);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await enterFullscreenAndLandscape();
      }
    } catch {
      // Ignore safely
    }
  };

  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - Math.max(0, Math.min(1, hud.boostEnergy)));
  const stageNum = hud.stageIndex + 1;
  const curMakhroj = hud.targetLetter.base.makhroj;

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-300 font-display select-none">
      {/* Isolated 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Kinetic Radial Edge Motion Blur Streaks (keeps center viewport & Arabic letters 100% razor-sharp) */}
      {hud.mode === 'playing' && hud.motionBlur > 0.08 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          style={{
            opacity: Math.min(0.35, (hud.motionBlur - 0.08) * 0.45),
            background:
              'radial-gradient(circle at 50% 50%, rgba(255,255,255,0) 62%, rgba(255,252,240,0.08) 88%, rgba(255,248,214,0.16) 100%)',
          }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
            className="h-full w-full"
            style={{ transform: `scale(${1.0 + hud.motionBlur * 0.06})` }}
          >
            <g stroke="rgba(255,253,240,0.62)" strokeLinecap="round" fill="none">
              <line x1="0" y1="70" x2="120" y2="115" strokeWidth="3.2" />
              <line x1="0" y1="210" x2="95" y2="232" strokeWidth="2.4" />
              <line x1="0" y1="390" x2="105" y2="365" strokeWidth="2.8" />
              <line x1="0" y1="530" x2="130" y2="485" strokeWidth="3.4" />
              <line x1="1000" y1="65" x2="875" y2="112" strokeWidth="3.0" />
              <line x1="1000" y1="215" x2="900" y2="236" strokeWidth="2.4" />
              <line x1="1000" y1="395" x2="892" y2="368" strokeWidth="2.8" />
              <line x1="1000" y1="535" x2="870" y2="488" strokeWidth="3.2" />
              <line x1="190" y1="0" x2="235" y2="75" strokeWidth="2.2" />
              <line x1="810" y1="0" x2="765" y2="75" strokeWidth="2.2" />
              <line x1="210" y1="600" x2="255" y2="528" strokeWidth="2.2" />
              <line x1="790" y1="600" x2="745" y2="528" strokeWidth="2.2" />
            </g>
          </svg>
        </div>
      )}

      {/* Friendly Portrait Warning Overlay */}
      <div
        className="portrait-warning fixed inset-0 z-50 flex-col items-center justify-center gap-6 px-8 text-center"
        style={{ background: 'linear-gradient(180deg, #38bdf8 0%, #86efac 100%)' }}
      >
        <div className="animate-phone-tilt flex h-32 w-20 flex-col items-center justify-between rounded-[18px] border-[5px] border-white bg-sky-600 p-2.5 shadow-xl">
          <div className="h-1.5 w-8 rounded-full bg-white/75" />
          <div className="flex flex-1 items-center justify-center">
            <span className="font-arabic text-4xl font-bold text-amber-200">بَ</span>
          </div>
          <div className="h-2.5 w-2.5 rounded-full bg-white/85" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-white drop-shadow">Putar HP-mu ya!</h2>
          <p className="mt-2 text-lg font-medium text-sky-950/85">
            Miringkan layar supaya petualangan 29 Rintangan Negeri Dino luas & seru!
          </p>
        </div>
      </div>

      {/* ================= TITLE SCREEN ================= */}
      {hud.mode === 'title' && (
        <div className="safe-pad pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between py-3 sm:py-5">
          {/* Top-right compact Visual Effects button on Title Screen */}
          <div className="pointer-events-auto absolute right-3 top-3 z-30 sm:right-5 sm:top-5">
            <button
              type="button"
              onClick={() => setShowGfxMenu(true)}
              aria-label="Atur Efek Visual"
              className="toy-btn flex cursor-pointer items-center gap-1.5 rounded-full border-[3px] border-white bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-lg sm:px-4 sm:py-2 sm:text-sm"
            >
              <SlidersHorizontal className="h-4 w-4 text-sky-600" />
              <span>Grafis: {GFX_LABEL[hud.graphicsQuality]}</span>
            </button>
          </div>

          {/* Playful SVG Title Lockup with Layered Depth & Gold Specular Sheen */}
          <div className="animate-float-gentle flex flex-col items-center">
            <svg
              viewBox="0 0 640 164"
              className="h-auto w-[min(90vw,516px)] drop-shadow-[0_10px_18px_rgba(12,50,68,0.38)]"
              role="img"
              aria-label="Petualangan Hijaiyah di Negeri Dino"
            >
              <defs>
                <linearGradient id="sunTitle" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff9b0" />
                  <stop offset="48%" stopColor="#fde047" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
                <linearGradient id="leafSub" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="55%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
              </defs>
              <rect
                x="88"
                y="102"
                width="464"
                height="48"
                rx="24"
                fill="rgba(4, 62, 46, 0.34)"
              />
              <rect
                x="88"
                y="98"
                width="464"
                height="48"
                rx="24"
                fill="url(#leafSub)"
                stroke="#fffef5"
                strokeWidth="5"
              />
              <text
                x="320"
                y="78"
                textAnchor="middle"
                fill="rgba(6, 48, 36, 0.32)"
                stroke="rgba(6, 48, 36, 0.32)"
                strokeWidth="12"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontSize="56"
                fontWeight="700"
              >
                Petualangan Hijaiyah
              </text>
              <text
                x="320"
                y="74"
                textAnchor="middle"
                fill="#ffffff"
                stroke="#0f5132"
                strokeWidth="12"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontSize="56"
                fontWeight="700"
              >
                Petualangan Hijaiyah
              </text>
              <text
                x="320"
                y="74"
                textAnchor="middle"
                fill="url(#sunTitle)"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontSize="56"
                fontWeight="700"
              >
                Petualangan Hijaiyah
              </text>
              <text
                x="320"
                y="131"
                textAnchor="middle"
                fill="#fffdf5"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontSize="23"
                fontWeight="700"
              >
                di Negeri Dino · 29 Rintangan Iqra
              </text>
            </svg>
          </div>

          {/* Bottom-centered Level Cards + MULAI MAIN + Stage Picker */}
          <div className="pointer-events-auto flex flex-col items-center gap-2.5 pb-1">
            <div className="flex flex-wrap items-stretch justify-center gap-2 px-2">
              {LEVEL_METAS.map((lm) => {
                const unlocked = isLevelUnlocked(lm.id, hud.completedByLevel);
                const selected = lm.id === hud.levelId && unlocked;
                const doneCount = (hud.completedByLevel[lm.id] ?? []).length;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => engineRef.current?.selectLevelOnTitle(lm.id)}
                    className={`flex min-w-[128px] flex-col items-center rounded-2xl border-[3px] px-3.5 py-2 text-center transition-transform sm:min-w-[154px] ${
                      !unlocked
                        ? 'cursor-not-allowed border-white/75 text-slate-600 shadow-[0_5px_14px_rgba(15,23,42,0.22)]'
                        : selected
                          ? 'scale-105 cursor-pointer border-amber-100 text-white shadow-[0_6px_0_rgba(15,48,38,0.25),0_12px_24px_rgba(15,48,38,0.3)] active:scale-95'
                          : 'cursor-pointer border-white/95 text-slate-800 shadow-[0_4px_0_rgba(15,48,38,0.16),0_10px_20px_rgba(15,48,38,0.22)] hover:-translate-y-0.5 active:scale-95'
                    }`}
                    style={
                      !unlocked
                        ? { backgroundColor: 'rgba(235, 241, 246, 0.92)' }
                        : selected
                          ? {
                              backgroundColor: lm.themeColor,
                              backgroundImage:
                                'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(0,0,0,0.08) 100%)',
                            }
                          : { backgroundColor: 'rgba(255, 253, 248, 0.94)' }
                    }
                  >
                    <div className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide">
                      {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                      <span>
                        {lm.title} · {lm.shortTag}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-bold tabular-nums ${
                        !unlocked
                          ? 'text-slate-500'
                          : selected
                            ? 'text-amber-100'
                            : 'text-emerald-700'
                      }`}
                    >
                      {unlocked ? `Progres: ${doneCount}/29` : `Selesaikan Lv ${lm.id - 1}`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleStartClick}
                className="toy-btn flex cursor-pointer items-center gap-2.5 rounded-full border-4 border-amber-50 px-8 py-3 text-xl font-bold tracking-wide text-white sm:px-11 sm:py-3.5 sm:text-2xl"
                style={{
                  background: 'linear-gradient(180deg, #ffa94d 0%, #f97316 58%, #dc4a0c 100%)',
                }}
              >
                <Play className="h-6 w-6 fill-white sm:h-7 sm:w-7" />
                {stageNum > 1 ? `LANJUT POS ${stageNum}/29` : 'MULAI MAIN'}
              </button>

              <button
                type="button"
                onClick={() => openStagePicker(hud.levelId)}
                className="toy-btn flex cursor-pointer items-center gap-2 rounded-full border-4 border-white px-5 py-3 text-sm font-bold text-white sm:text-base"
                style={{
                  background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
                }}
              >
                <LayoutGrid className="h-5 w-5" />
                29 Rintangan
              </button>
            </div>

            <p
              className="rounded-xl border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(0,0,0,0.28)] sm:text-sm"
              style={{ backgroundColor: 'rgba(15, 34, 48, 0.72)' }}
            >
              Joystick/WASD Jalan · Shift Lari · C Jongkok · Spasi Lompat · Q/E Kamera
            </p>
          </div>
        </div>
      )}

      {/* ================= PLAYING HUD ================= */}
      {(hud.mode === 'playing' || hud.mode === 'quiz') && (
        <div className="safe-pad pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left: Rintangan X/29 + Active Target Letter + Makhroj/Harakat Icon */}
            <div className="flex items-center gap-2">
              <div
                className={`flex h-14 min-w-14 flex-col items-center justify-center rounded-2xl border-[3px] border-white bg-amber-300 px-2.5 text-slate-900 shadow-lg sm:h-[66px] sm:min-w-[66px] ${
                  hud.wrongHintPulse > 0 ? 'animate-soft-shake ring-4 ring-rose-400' : 'animate-target-bounce'
                }`}
              >
                <span className="font-arabic text-3xl font-bold leading-none sm:text-4xl">
                  {hud.targetLetter.displayGlyph}
                </span>
                <span className="text-[10px] font-bold leading-none text-amber-950">
                  {hud.targetLetter.displayName}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 rounded-xl border-2 border-white/90 bg-white/92 px-2.5 py-1 text-xs font-bold text-emerald-900 shadow-sm tabular-nums sm:text-sm">
                  <span>Rintangan {stageNum}/29</span>
                  <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 sm:text-[11px]">
                    {hud.dinoCount} Dino
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {hud.levelId === 3 ? (
                    <div className="flex items-center gap-1.5 rounded-xl border-2 border-white/90 bg-white/92 px-2 py-0.5 text-[11px] font-bold text-slate-800 shadow-sm sm:text-xs">
                      <MakhrojIcon kind={curMakhroj} className="h-5 w-5 shrink-0" />
                      <span>{MAKHROJ_META[curMakhroj].shortLabel}</span>
                    </div>
                  ) : hud.targetLetter.harakatLabel ? (
                    <div className="rounded-xl border-2 border-white/90 bg-white/92 px-2 py-0.5 text-[11px] font-bold text-sky-800 shadow-sm sm:text-xs">
                      {hud.targetLetter.harakatLabel}
                    </div>
                  ) : null}
                  {hud.mode === 'playing' && (
                    <div
                      className={`flex items-center gap-1 rounded-xl border-2 border-white/90 px-2 py-0.5 text-[11px] font-bold shadow-sm tabular-nums sm:text-xs ${
                        hud.relocateSeconds <= 3
                          ? 'bg-rose-500 text-white'
                          : hud.relocateSeconds <= 5
                            ? 'bg-amber-400 text-amber-950'
                            : 'bg-indigo-600 text-white'
                      }`}
                    >
                      <Timer className="h-3.5 w-3.5 shrink-0" />
                      <span>Pindah {hud.relocateSeconds}d</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Center Dynamic Alert */}
            <div className="hidden flex-1 justify-center px-2 sm:flex">
              {hud.isChased && !hud.inSafeZone ? (
                <div className="animate-pop-in flex items-center gap-2 rounded-full border-2 border-white bg-rose-500 px-4 py-1.5 text-sm font-bold text-white shadow-md">
                  <ShieldCheck className="h-5 w-5" />
                  Ayo lari ke Titik Aman / Goa / semak!
                </div>
              ) : hud.inCaveName ? (
                <div className="animate-pop-in rounded-full border-2 border-white bg-indigo-600 px-4 py-1 text-sm font-bold text-white shadow-md">
                  Di dalam {hud.inCaveName}
                </div>
              ) : hud.inBush ? (
                <div className="animate-pop-in rounded-full border-2 border-white bg-emerald-600 px-4 py-1 text-sm font-bold text-white shadow-md">
                  Tersembunyi di semak!
                </div>
              ) : hud.toast ? (
                <div
                  key={hud.toast.id}
                  className={`animate-pop-in rounded-full border-2 border-white px-4 py-1.5 text-sm font-bold text-white shadow-md ${
                    hud.toast.tone === 'good'
                      ? 'bg-emerald-500'
                      : hud.toast.tone === 'safe'
                        ? 'bg-teal-500'
                        : hud.toast.tone === 'warn'
                          ? 'bg-amber-500'
                          : 'bg-sky-500'
                  }`}
                >
                  {hud.toast.text}
                </div>
              ) : null}
            </div>

            {/* Top-Right Utility Controls */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <div className="hidden h-10 items-center whitespace-nowrap rounded-xl border-2 border-white/85 bg-white/92 px-2.5 text-sm font-bold text-emerald-900 shadow-sm md:flex sm:h-11">
                Lv {hud.levelId}
              </div>
              <div className="flex h-10 items-center gap-1 whitespace-nowrap rounded-xl border-2 border-white/85 bg-amber-300 px-2.5 text-sm font-bold text-amber-950 shadow-sm tabular-nums sm:h-11">
                <Star className="h-4 w-4 fill-amber-600 text-amber-700" />
                {hud.stars}
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.speakCurrentTarget()}
                aria-label="Dengarkan Pelafalan"
                className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-sky-500 text-white sm:h-11 sm:w-11"
              >
                <Volume2 className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Nyalakan Suara' : 'Matikan Suara'}
                className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-white/92 text-sky-700 sm:h-11 sm:w-11"
              >
                {hud.muted ? <VolumeX className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => setShowGfxMenu(true)}
                aria-label="Atur Efek Visual"
                className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-white/92 text-indigo-600 sm:h-11 sm:w-11"
              >
                <SlidersHorizontal className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => openStagePicker(hud.levelId)}
                aria-label="Daftar 29 Rintangan"
                className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-white/92 text-emerald-700 sm:h-11 sm:w-11"
              >
                <LayoutGrid className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                className="toy-btn hidden h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-white/92 text-emerald-700 sm:flex sm:h-11 sm:w-11"
              >
                {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.backToTitle()}
                aria-label="Menu Utama"
                className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-white bg-white/92 text-slate-700 sm:h-11 sm:w-11"
              >
                <Home className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mobile Compact Status Banner */}
          <div className="flex justify-center sm:hidden">
            {hud.isChased && !hud.inSafeZone ? (
              <div className="animate-pop-in flex items-center gap-1.5 rounded-full border-2 border-white bg-rose-500 px-3.5 py-1 text-xs font-bold text-white shadow-md">
                <ShieldCheck className="h-4 w-4" />
                Lari ke Titik Aman / semak!
              </div>
            ) : hud.toast ? (
              <div className="animate-pop-in rounded-full border-2 border-white bg-emerald-500 px-3.5 py-1 text-xs font-bold text-white shadow-md">
                {hud.toast.text}
              </div>
            ) : null}
          </div>

          {/* Bottom Controls */}
          <div className="flex items-end justify-between">
            <VirtualJoystick onMove={(x, y) => engineRef.current?.setJoystick(x, y)} />

            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Putar Kamera Kiri"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.setCameraTurn(-1);
                  }}
                  onPointerUp={() => engineRef.current?.setCameraTurn(0)}
                  onPointerLeave={() => engineRef.current?.setCameraTurn(0)}
                  onPointerCancel={() => engineRef.current?.setCameraTurn(0)}
                  className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-white/82 text-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Putar Kamera Kanan"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.setCameraTurn(1);
                  }}
                  onPointerUp={() => engineRef.current?.setCameraTurn(0)}
                  onPointerLeave={() => engineRef.current?.setCameraTurn(0)}
                  onPointerCancel={() => engineRef.current?.setCameraTurn(0)}
                  className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-white/82 text-slate-700"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  aria-label="Jongkok Sembunyi"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    setSneakPressed(true);
                    engineRef.current?.setTouchSneak(true);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    setSneakPressed(false);
                    engineRef.current?.setTouchSneak(false);
                  }}
                  onTouchCancel={() => {
                    setSneakPressed(false);
                    engineRef.current?.setTouchSneak(false);
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSneakPressed(true);
                    engineRef.current?.setTouchSneak(true);
                  }}
                  onMouseUp={() => {
                    setSneakPressed(false);
                    engineRef.current?.setTouchSneak(false);
                  }}
                  onMouseLeave={() => {
                    if (sneakPressed) {
                      setSneakPressed(false);
                      engineRef.current?.setTouchSneak(false);
                    }
                  }}
                  className="toy-btn flex h-[60px] w-[60px] cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-white text-white sm:h-[66px] sm:w-[66px]"
                  style={{
                    background:
                      sneakPressed || hud.isSneaking
                        ? 'linear-gradient(180deg, #10b981 0%, #047857 100%)'
                        : 'linear-gradient(180deg, #34d399 0%, #059669 100%)',
                    touchAction: 'none',
                  }}
                >
                  <ArrowDownToLine className="h-6 w-6 stroke-[2.8]" />
                  <span className="text-[9px] font-bold leading-none">ENDAP</span>
                </button>

                <button
                  type="button"
                  aria-label="Lompat"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    engineRef.current?.triggerJump();
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.triggerJump();
                  }}
                  className="toy-btn flex h-[56px] w-[56px] cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-white text-white sm:h-[62px] sm:w-[62px]"
                  style={{ background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)' }}
                >
                  <ArrowUp className="h-6 w-6 stroke-[3]" />
                </button>

                <button
                  type="button"
                  aria-label="Lari Cepat"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    setBoostPressed(true);
                    engineRef.current?.setTouchBoost(true);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    setBoostPressed(false);
                    engineRef.current?.setTouchBoost(false);
                  }}
                  onTouchCancel={() => {
                    setBoostPressed(false);
                    engineRef.current?.setTouchBoost(false);
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setBoostPressed(true);
                    engineRef.current?.setTouchBoost(true);
                  }}
                  onMouseUp={() => {
                    setBoostPressed(false);
                    engineRef.current?.setTouchBoost(false);
                  }}
                  onMouseLeave={() => {
                    if (boostPressed) {
                      setBoostPressed(false);
                      engineRef.current?.setTouchBoost(false);
                    }
                  }}
                  className="toy-btn relative flex h-[84px] w-[84px] cursor-pointer flex-col items-center justify-center rounded-full border-4 border-white text-white sm:h-[94px] sm:w-[94px]"
                  style={{
                    background: boostPressed
                      ? 'linear-gradient(180deg, #facc15 0%, #ea580c 100%)'
                      : 'linear-gradient(180deg, #fb923c 0%, #ea580c 100%)',
                    touchAction: 'none',
                  }}
                >
                  <svg
                    viewBox="0 0 88 88"
                    className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="5"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <Zap className="h-8 w-8 fill-yellow-200 text-white sm:h-9 sm:w-9" />
                  <span className="-mt-0.5 text-[10px] font-bold tracking-wide sm:text-[11px]">LARI!</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= INTERACTIVE QUIZ CARD MODAL ================= */}
      {hud.mode === 'quiz' && hud.quizQuestions.length > 0 && (
        <QuizCardModal
          key={`${hud.levelId}-${hud.stageIndex}`}
          stageNumber={stageNum}
          questions={hud.quizQuestions}
          onSpeak={(ar, name) => engineRef.current?.speakText(ar, name)}
          onWrong={() => engineRef.current?.notifyQuizWrong()}
          onAllCorrect={() => engineRef.current?.completeStageQuiz()}
        />
      )}

      {/* ================= STAGE CLEAR / LEVEL CLEAR MODAL ================= */}
      {(hud.mode === 'stageClear' || hud.mode === 'levelClear') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-sky-900/35 p-4">
          <div className="toy-card animate-pop-in flex w-full max-w-md flex-col items-center gap-4 rounded-[32px] border-[5px] border-white bg-gradient-to-b from-amber-50 to-white px-6 py-6 text-center">
            <div className="flex items-center gap-2 text-amber-400">
              <Star className="h-8 w-8 fill-amber-300" />
              <Star className="h-11 w-11 fill-amber-400" />
              <Star className="h-8 w-8 fill-amber-300" />
            </div>

            <div>
              <h2 className="text-3xl font-bold text-emerald-700">
                {hud.mode === 'levelClear' ? `Level ${hud.levelId} Tamat!` : `Rintangan ${stageNum}/29 Selesai!`}
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {hud.mode === 'levelClear'
                  ? `Hebat sekali! Semua 29 rintangan selesai! Total Bintang: ${hud.stars}`
                  : `Gerbang terbuka! +2 Bintang untuk huruf ${hud.targetLetter.displayGlyph} (${hud.targetLetter.displayName})`}
              </p>
            </div>

            <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-[3px] border-emerald-300 bg-emerald-50 shadow-sm">
              <span className="font-arabic text-5xl font-bold text-emerald-900">
                {hud.targetLetter.displayGlyph}
              </span>
              <span className="text-xs font-bold text-emerald-700">{hud.targetLetter.displayName}</span>
            </div>

            <div className="mt-1 flex w-full items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openStagePicker(hud.levelId)}
                className="toy-btn flex cursor-pointer items-center gap-1.5 rounded-full border-4 border-white bg-sky-500 px-4 py-2.5 text-sm font-bold text-white"
              >
                <LayoutGrid className="h-4 w-4" />
                Daftar
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.nextStage()}
                className="toy-btn flex cursor-pointer items-center gap-2 rounded-full border-4 border-white px-7 py-2.5 text-base font-bold text-white"
                style={{ background: 'linear-gradient(180deg, #34d399 0%, #059669 100%)' }}
              >
                <Play className="h-5 w-5 fill-white" />
                {hud.mode === 'levelClear'
                  ? hud.levelId < 3
                    ? `Level ${hud.levelId + 1}`
                    : 'Main Lagi'
                  : `Rintangan ${stageNum + 1}/29`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 29-STAGE SELECTOR MODAL ================= */}
      {showStagePicker && (
        <StageSelectModal
          levelId={pickerLevelId}
          currentStage={pickerLevelId === hud.levelId ? hud.stageIndex : 0}
          completedByLevel={hud.completedByLevel}
          onChangeLevel={(lid) => setPickerLevelId(lid)}
          onSelectStage={(idx) => {
            setShowStagePicker(false);
            void enterFullscreenAndLandscape();
            engineRef.current?.openStage(pickerLevelId, idx);
          }}
          onClose={() => setShowStagePicker(false)}
        />
      )}

      {/* ================= VISUAL EFFECTS SETTINGS MODAL ================= */}
      {showGfxMenu && (
        <GraphicsSettingsModal
          value={hud.graphicsQuality}
          onSelect={(q) => engineRef.current?.setGraphicsQuality(q)}
          onClose={() => setShowGfxMenu(false)}
        />
      )}
    </div>
  );
}
