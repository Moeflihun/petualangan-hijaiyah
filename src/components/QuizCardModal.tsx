import { useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { QuizOption, QuizQuestion } from '../game/hijaiyahData';
import { MakhrojDiagram, MakhrojIcon } from './MakhrojVisuals';

interface QuizCardModalProps {
  stageNumber: number;
  questions: QuizQuestion[];
  onSpeak: (text: string, fallbackName: string) => void;
  onWrong: () => void;
  onAllCorrect: () => void;
}

export function QuizCardModal({
  stageNumber,
  questions,
  onSpeak,
  onWrong,
  onAllCorrect,
}: QuizCardModalProps) {
  const [qIdx, setQIdx] = useState(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [correctId, setCorrectId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const q = questions[qIdx];
  if (!q) return null;

  const handleChoice = (opt: QuizOption) => {
    if (correctId) return; // already advancing

    if (opt.correct) {
      setCorrectId(opt.id);
      setWrongId(null);
      setFeedback('Benar sekali! Hebat!');
      if (q.speakText && q.speakName) {
        onSpeak(q.speakText, q.speakName);
      }
      window.setTimeout(() => {
        if (qIdx + 1 < questions.length) {
          setQIdx((prev) => prev + 1);
          setCorrectId(null);
          setFeedback(null);
        } else {
          onAllCorrect();
        }
      }, 680);
    } else {
      setWrongId(opt.id);
      setFeedback('Coba lagi ya, kamu pasti bisa!');
      onWrong();
      window.setTimeout(() => {
        setWrongId((cur) => (cur === opt.id ? null : cur));
      }, 550);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-sky-950/38 p-3 sm:p-4">
      <div className="toy-card animate-pop-in flex w-full max-w-lg flex-col items-center gap-3 rounded-[28px] border-[5px] border-white bg-gradient-to-b from-amber-50 to-white px-5 py-4 text-center sm:px-6 sm:py-5">
        {/* Header Progress */}
        <div className="flex w-full items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700 sm:text-sm">
            Kuis Rintangan {stageNumber}/29
          </div>
          <div className="flex items-center gap-1.5">
            {questions.map((qq, i) => (
              <div
                key={qq.id}
                className={`h-2.5 w-7 rounded-full ${
                  i < qIdx
                    ? 'bg-emerald-500'
                    : i === qIdx
                      ? 'bg-amber-400'
                      : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Optional Arabic showcase + Listen button */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {q.showGlyph && (
            <div className="flex h-16 min-w-16 items-center justify-center rounded-2xl border-[3px] border-amber-300 bg-amber-100 px-3 shadow-sm">
              <span className="font-arabic text-4xl font-bold text-slate-900">
                {q.showGlyph}
              </span>
            </div>
          )}
          {q.speakText && q.speakName && (
            <button
              type="button"
              onClick={() => onSpeak(q.speakText!, q.speakName!)}
              className="toy-btn flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-white bg-sky-500 px-3.5 py-2 text-xs font-bold text-white sm:text-sm"
            >
              <Volume2 className="h-4 w-4" />
              Dengarkan
            </button>
          )}
        </div>

        {/* Optional Makhroj Cross-Section Diagram on Level 3 */}
        {q.showMakhrojDiagram && <MakhrojDiagram kind={q.showMakhrojDiagram} />}

        {/* Question Prompt */}
        <h3 className="text-base font-bold leading-snug text-slate-800 sm:text-lg">
          {q.prompt}
        </h3>

        {/* Big Friendly Choice Buttons */}
        <div className="grid w-full grid-cols-3 gap-2.5">
          {q.options.map((opt) => {
            const isCorrect = correctId === opt.id;
            const isWrong = wrongId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChoice(opt)}
                className={`toy-btn relative flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] px-2 py-2.5 transition-colors sm:min-h-[86px] ${
                  isCorrect
                    ? 'border-white bg-emerald-500 text-white'
                    : isWrong
                      ? 'animate-soft-shake border-white bg-rose-400 text-white'
                      : 'border-sky-200 bg-white text-slate-800 hover:bg-sky-50'
                }`}
              >
                {opt.makhrojIcon && (
                  <MakhrojIcon kind={opt.makhrojIcon} className="h-8 w-8" />
                )}
                <span
                  className={
                    opt.isArabic
                      ? 'font-arabic text-3xl font-bold leading-none sm:text-4xl'
                      : 'text-sm font-bold leading-tight sm:text-base'
                  }
                >
                  {opt.label}
                </span>
                {opt.sublabel && (
                  <span
                    className={`text-[10px] font-semibold leading-tight sm:text-xs ${
                      isCorrect || isWrong ? 'text-white/90' : 'text-slate-500'
                    }`}
                  >
                    {opt.sublabel}
                  </span>
                )}
                {isCorrect && (
                  <div className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-700 text-white">
                    <Check className="h-3.5 w-3.5 stroke-[3.5]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Gentle Encouragement Feedback */}
        <div
          className={`min-h-[22px] text-xs font-bold sm:text-sm ${
            correctId ? 'text-emerald-600' : wrongId ? 'text-amber-600' : 'text-slate-400'
          }`}
        >
          {feedback ?? 'Pilih jawaban yang paling tepat!'}
        </div>
      </div>
    </div>
  );
}
