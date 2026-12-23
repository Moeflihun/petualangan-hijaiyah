import { Check, Lock, X } from 'lucide-react';
import { getStageLetter } from '../game/hijaiyahData';
import { isLevelUnlocked, isStageUnlocked, LEVEL_METAS } from '../game/levels';

interface StageSelectModalProps {
  levelId: number;
  currentStage: number;
  completedByLevel: Record<number, number[]>;
  onChangeLevel: (levelId: number) => void;
  onSelectStage: (stageIndex: number) => void;
  onClose: () => void;
}

export function StageSelectModal({
  levelId,
  currentStage,
  completedByLevel,
  onChangeLevel,
  onSelectStage,
  onClose,
}: StageSelectModalProps) {
  const completedStages = completedByLevel[levelId] ?? [];
  const completedSet = new Set(completedStages);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/45 p-3 sm:p-5">
      <div className="toy-card animate-pop-in flex max-h-[90vh] w-full max-w-2xl flex-col gap-3 rounded-[28px] border-[5px] border-white bg-gradient-to-b from-sky-50 to-white p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-emerald-800 sm:text-2xl">
              Daftar 29 Rintangan
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Selesai: {completedStages.length}/29 · Selesaikan berurutan untuk membuka tahap berikutnya
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="toy-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-rose-500 text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Level Tabs with Sequential Lock */}
        <div className="flex items-center gap-2">
          {LEVEL_METAS.map((lm) => {
            const unlocked = isLevelUnlocked(lm.id, completedByLevel);
            const active = lm.id === levelId;
            return (
              <button
                key={lm.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (unlocked) onChangeLevel(lm.id);
                }}
                className={`flex flex-1 items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-xs font-bold transition-transform sm:text-sm ${
                  !unlocked
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : active
                      ? 'cursor-pointer border-white text-white shadow active:scale-95'
                      : 'cursor-pointer border-sky-200 bg-white text-slate-700 hover:bg-sky-50 active:scale-95'
                }`}
                style={unlocked && active ? { backgroundColor: lm.themeColor } : undefined}
              >
                {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">
                  {lm.title} · {lm.shortTag}
                </span>
              </button>
            );
          })}
        </div>

        {/* 29 Hijaiyah Stage Grid with Sequential Lock */}
        <div className="grid flex-1 grid-cols-5 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-7">
          {Array.from({ length: 29 }, (_, idx) => {
            const info = getStageLetter(levelId, idx);
            const done = completedSet.has(idx);
            const unlocked = isStageUnlocked(levelId, idx, completedByLevel);
            const isCur = idx === currentStage && unlocked;
            return (
              <button
                key={`${levelId}-${idx}`}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (unlocked) onSelectStage(idx);
                }}
                className={`relative flex flex-col items-center justify-center rounded-2xl border-2 px-1 py-2 transition-transform ${
                  !unlocked
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : done
                      ? 'cursor-pointer border-emerald-300 bg-emerald-500 text-white active:scale-95'
                      : isCur
                        ? 'cursor-pointer border-amber-500 bg-amber-300 text-amber-950 shadow active:scale-95'
                        : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50 active:scale-95'
                }`}
              >
                <span className="text-[10px] font-bold leading-none opacity-80">
                  {idx + 1}
                </span>
                {unlocked ? (
                  <span className="font-arabic mt-0.5 text-2xl font-bold leading-none">
                    {info.displayGlyph}
                  </span>
                ) : (
                  <Lock className="my-1 h-5 w-5 text-slate-400" />
                )}
                <span className="mt-0.5 truncate text-[9px] font-bold opacity-85">
                  {unlocked ? info.displayName : 'Terkunci'}
                </span>
                {done && (
                  <div className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-emerald-800 text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
