import { Feather, Gauge, Sparkles, X } from 'lucide-react';
import type { GraphicsQuality } from '../game/GameEngine';

interface GraphicsSettingsModalProps {
  value: GraphicsQuality;
  onSelect: (quality: GraphicsQuality) => void;
  onClose: () => void;
}

const OPTIONS: Array<{
  id: GraphicsQuality;
  label: string;
  subtitle: string;
  detail: string;
  accent: string;
  gradient: string;
  icon: typeof Feather;
}> = [
  {
    id: 'low',
    label: 'Rendah',
    subtitle: 'Hemat & Lancar',
    detail: 'Cocok untuk HP lama & laptop ringan. Tanpa bayangan, pantulan air, dan bloom.',
    accent: 'text-emerald-700',
    gradient: 'linear-gradient(180deg, #34d399 0%, #059669 100%)',
    icon: Feather,
  },
  {
    id: 'medium',
    label: 'Sedang',
    subtitle: 'Seimbang',
    detail: 'Tajam & ringan untuk kebanyakan perangkat. Bayangan lembut, partikel & bloom halus.',
    accent: 'text-sky-700',
    gradient: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
    icon: Gauge,
  },
  {
    id: 'high',
    label: 'Tinggi',
    subtitle: 'Efek Lengkap',
    detail: 'Kualitas maksimal dengan pantulan air nyata, cahaya penuh, dan resolusi tinggi.',
    accent: 'text-amber-700',
    gradient: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 100%)',
    icon: Sparkles,
  },
];

export function GraphicsSettingsModal({
  value,
  onSelect,
  onClose,
}: GraphicsSettingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-sky-950/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gfx-modal-title"
    >
      <div
        className="toy-card animate-pop-in relative w-full max-w-md rounded-[30px] border-[5px] border-white bg-gradient-to-b from-amber-50 to-white px-5 py-5 text-slate-800 shadow-2xl sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="gfx-modal-title" className="text-2xl font-bold text-emerald-800">
              Efek Visual
            </h2>
            <p className="text-xs font-medium text-slate-600 sm:text-sm">
              Pilih tampilan sesuai kemampuan perangkatmu
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Menu Efek Visual"
            className="toy-btn flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt.id)}
                className={`flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border-[3px] px-4 py-3 text-left transition-transform active:scale-[0.98] ${
                  active
                    ? 'border-amber-200 text-white shadow-[0_5px_0_rgba(15,48,38,0.2),0_10px_18px_rgba(15,48,38,0.2)]'
                    : 'border-slate-200/90 bg-white text-slate-800 shadow-[0_3px_0_rgba(15,23,42,0.08)] hover:border-sky-300'
                }`}
                style={active ? { background: opt.gradient } : undefined}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-white/25 text-white' : `bg-slate-100 ${opt.accent}`
                  }`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold leading-tight">{opt.label}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold leading-none ${
                        active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {opt.subtitle}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs leading-snug ${
                      active ? 'text-white/95' : 'text-slate-500'
                    }`}
                  >
                    {opt.detail}
                  </p>
                </div>
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    active ? 'border-white bg-white/30' : 'border-slate-300 bg-white'
                  }`}
                >
                  {active && <span className="h-3 w-3 rounded-full bg-white" />}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="toy-btn mt-4 w-full cursor-pointer rounded-full border-4 border-white py-2.5 text-base font-bold text-white"
          style={{ background: 'linear-gradient(180deg, #34d399 0%, #059669 100%)' }}
        >
          Selesai
        </button>
      </div>
    </div>
  );
}
