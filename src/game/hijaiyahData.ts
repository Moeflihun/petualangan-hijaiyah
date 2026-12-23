export type HarakatKind = 'none' | 'fathah' | 'kasrah' | 'dhammah';
export type MakhrojKind = 'bibir' | 'lidah' | 'tenggorokan' | 'rongga' | 'hidung';
export type DinoSpecies = 'trex' | 'triceratops' | 'raptor';

export interface BaseHijaiyahDef {
  index: number; // 0..28
  glyph: string;
  name: string;
  baseSound: string;
  arabicSpeak: string;
  accentHex: string;
  dotsQuestion: string;
  shapeHint: string;
  similarIndices: number[]; // indices into HIJAIYAH_29 for realistic distractors
  makhroj: MakhrojKind;
  makhrojTitle: string;
  makhrojDesc: string;
  pronunciationTip: string;
  ghunnahTip?: boolean;
}

export interface QuizOption {
  id: string;
  label: string;
  sublabel?: string;
  isArabic?: boolean;
  makhrojIcon?: MakhrojKind;
  correct: boolean;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  showGlyph?: string;
  speakText?: string;
  speakName?: string;
  showMakhrojDiagram?: MakhrojKind;
  options: QuizOption[];
}

export const MAKHROJ_META: Record<
  MakhrojKind,
  { title: string; shortLabel: string; arabicTerm: string; color: string; desc: string }
> = {
  bibir: {
    title: 'Bibir (Asy-Syafatan)',
    shortLabel: 'Bibir',
    arabicTerm: 'Asy-Syafatan',
    color: '#ec4899',
    desc: 'Huruf keluar dari pertemuan kedua bibir.',
  },
  lidah: {
    title: 'Lidah (Al-Lisan)',
    shortLabel: 'Lidah',
    arabicTerm: 'Al-Lisan',
    color: '#0ea5e9',
    desc: 'Huruf keluar dengan bantuan gerakan lidah.',
  },
  tenggorokan: {
    title: 'Tenggorokan (Al-Halq)',
    shortLabel: 'Tenggorokan',
    arabicTerm: 'Al-Halq',
    color: '#f59e0b',
    desc: 'Huruf keluar dari dalam tenggorokan.',
  },
  rongga: {
    title: 'Rongga Mulut (Al-Jauf)',
    shortLabel: 'Rongga Mulut',
    arabicTerm: 'Al-Jauf',
    color: '#10b981',
    desc: 'Suara mengalir bebas dari rongga mulut dan tenggorokan.',
  },
  hidung: {
    title: 'Pangkal Hidung (Al-Khaisyum)',
    shortLabel: 'Pangkal Hidung',
    arabicTerm: 'Al-Khaisyum',
    color: '#8b5cf6',
    desc: 'Bunyi dengung (ghunnah) keluar lembut lewat pangkal hidung.',
  },
};

/**
 * Exact 29 Hijaiyah letters in Iqra order:
 * ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن و هـ ء ي
 */
export const HIJAIYAH_29: BaseHijaiyahDef[] = [
  {
    index: 0, glyph: 'ا', name: 'Alif', baseSound: 'a', arabicSpeak: 'أَلِف', accentHex: '#f59e0b',
    dotsQuestion: 'Huruf mana yang tegak lurus tanpa titik?',
    shapeHint: 'Seperti tongkat lurus berdiri.',
    similarIndices: [1, 22, 7],
    makhroj: 'rongga', makhrojTitle: 'Rongga Mulut (Al-Jauf)',
    makhrojDesc: 'Saat dibaca panjang, suara Alif mengalir lega dari rongga mulut.',
    pronunciationTip: 'Buka mulut lega dan ucapkan "A!"',
  },
  {
    index: 1, glyph: 'ب', name: 'Ba', baseSound: 'ba', arabicSpeak: 'بَاء', accentHex: '#10b981',
    dotsQuestion: 'Mana huruf mangkuk yang punya 1 titik di bawah?',
    shapeHint: 'Mangkuk dengan 1 titik di bawah.',
    similarIndices: [2, 3, 24],
    makhroj: 'bibir', makhrojTitle: 'Bibir (Asy-Syafatan)',
    makhrojDesc: 'Keluar dari pertemuan kedua bibir yang dirapatkan.',
    pronunciationTip: 'Rapatkan bibir lalu buka sambil ucap "Ba!"',
  },
  {
    index: 2, glyph: 'ت', name: 'Ta', baseSound: 'ta', arabicSpeak: 'تَاء', accentHex: '#3b82f6',
    dotsQuestion: 'Mana huruf yang punya 2 titik di atas?',
    shapeHint: 'Mangkuk dengan 2 titik di atas.',
    similarIndices: [1, 3, 24],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menyentuh pangkal gigi seri atas.',
    pronunciationTip: 'Sentuh belakang gigi atas dengan ujung lidah: "Ta!"',
  },
  {
    index: 3, glyph: 'ث', name: 'Tsa', baseSound: 'tsa', arabicSpeak: 'ثَاء', accentHex: '#ec4899',
    dotsQuestion: 'Mana huruf yang punya 3 titik di atas?',
    shapeHint: 'Mangkuk dengan 3 titik membentuk segitiga di atas.',
    similarIndices: [1, 2, 12],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah keluar sedikit menyentuh tepi gigi seri atas.',
    pronunciationTip: 'Sentuh lembut ujung gigi atas: "Tsa!"',
  },
  {
    index: 4, glyph: 'ج', name: 'Jim', baseSound: 'ja', arabicSpeak: 'جِيم', accentHex: '#f97316',
    dotsQuestion: 'Mana huruf berperut besar dengan 1 titik di tengah?',
    shapeHint: 'Lengkungan perut besar berisi 1 titik di dalam.',
    similarIndices: [5, 6, 17],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Tengah lidah diangkat mendekati langit-langit atas.',
    pronunciationTip: 'Ucapkan mantap dari tengah lidah: "Ja!"',
  },
  {
    index: 5, glyph: 'ح', name: 'Ha', baseSound: 'ha', arabicSpeak: 'حَاء', accentHex: '#06b6d4',
    dotsQuestion: 'Mana huruf serupa Jim yang tidak punya titik sama sekali?',
    shapeHint: 'Perut melengkung bersih tanpa titik.',
    similarIndices: [4, 6, 17],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar bersih dari bagian tengah tenggorokan.',
    pronunciationTip: 'Hembuskan napas halus dari tengah tenggorokan: "Ha!"',
  },
  {
    index: 6, glyph: 'خ', name: 'Kho', baseSound: 'kho', arabicSpeak: 'خَاء', accentHex: '#a855f7',
    dotsQuestion: 'Mana huruf serupa Jim yang punya 1 titik di atas kepala?',
    shapeHint: 'Lengkungan perut dengan 1 titik di atas.',
    similarIndices: [4, 5, 18],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar dari bagian atas tenggorokan.',
    pronunciationTip: 'Ucapkan lembut agak serak di tenggorokan atas: "Kho!"',
  },
  {
    index: 7, glyph: 'د', name: 'Dal', baseSound: 'da', arabicSpeak: 'دَال', accentHex: '#eab308',
    dotsQuestion: 'Mana huruf melengkung kecil tanpa titik yang bunyinya Da?',
    shapeHint: 'Melengkung menghadap kiri tanpa titik.',
    similarIndices: [8, 9, 10],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menekan pangkal gigi seri atas.',
    pronunciationTip: 'Tekan ringan belakang gigi atas: "Da!"',
  },
  {
    index: 8, glyph: 'ذ', name: 'Dzal', baseSound: 'dza', arabicSpeak: 'ذَال', accentHex: '#ef4444',
    dotsQuestion: 'Mana huruf serupa Dal yang punya 1 titik di atas?',
    shapeHint: 'Seperti Dal dengan 1 titik di atas.',
    similarIndices: [7, 9, 10],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menyentuh tepi gigi seri atas.',
    pronunciationTip: 'Sentuh tepi gigi atas lembut: "Dza!"',
  },
  {
    index: 9, glyph: 'ر', name: 'Ro', baseSound: 'ro', arabicSpeak: 'رَاء', accentHex: '#14b8a6',
    dotsQuestion: 'Mana huruf mirip bulan sabit melengkung tanpa titik?',
    shapeHint: 'Lengkungan tipis seperti bulan sabit tanpa titik.',
    similarIndices: [10, 7, 25],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menyentuh gusi atas sedikit bergetar ringan.',
    pronunciationTip: 'Ucapkan "Ro!" dengan ujung lidah ringan.',
  },
  {
    index: 10, glyph: 'ز', name: 'Zai', baseSound: 'za', arabicSpeak: 'زَاي', accentHex: '#6366f1',
    dotsQuestion: 'Mana huruf mirip Ro yang punya 1 titik di atas?',
    shapeHint: 'Seperti bulan sabit dengan 1 titik di atas.',
    similarIndices: [9, 8, 25],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah dekat gigi seri bawah dengan bunyi mendesis.',
    pronunciationTip: 'Ucapkan mendesis seperti lebah: "Za!"',
  },
  {
    index: 11, glyph: 'س', name: 'Sin', baseSound: 'sa', arabicSpeak: 'سِين', accentHex: '#f59e0b',
    dotsQuestion: 'Mana huruf bergerigi 3 tanpa titik?',
    shapeHint: 'Punya gigi-gigi kecil tanpa titik.',
    similarIndices: [12, 13, 14],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah dekat gigi bawah menghasilkan desis halus.',
    pronunciationTip: 'Ucapkan dengan desis halus: "Sa!"',
  },
  {
    index: 12, glyph: 'ش', name: 'Syin', baseSound: 'sya', arabicSpeak: 'شِين', accentHex: '#ec4899',
    dotsQuestion: 'Mana huruf bergerigi 3 dengan 3 titik di atas?',
    shapeHint: 'Seperti Sin dengan 3 titik di atas.',
    similarIndices: [11, 3, 14],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Tengah lidah terangkat sehingga angin menyebar di mulut.',
    pronunciationTip: 'Sebarkan udara lembut: "Sya!"',
  },
  {
    index: 13, glyph: 'ص', name: 'Shod', baseSound: 'sho', arabicSpeak: 'صَاد', accentHex: '#0ea5e9',
    dotsQuestion: 'Mana huruf berkepala oval tanpa titik yang berbunyi Sho?',
    shapeHint: 'Kepala oval lebar + mangkuk tanpa titik.',
    similarIndices: [14, 11, 15],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Suara tebal dengan ujung lidah dekat gigi bawah.',
    pronunciationTip: 'Ucapkan tebal dan bulat: "Sho!"',
  },
  {
    index: 14, glyph: 'ض', name: 'Dhod', baseSound: 'dho', arabicSpeak: 'ضَاد', accentHex: '#22c55e',
    dotsQuestion: 'Mana huruf serupa Shod yang punya 1 titik di atas?',
    shapeHint: 'Kepala oval lebar dengan 1 titik di atas.',
    similarIndices: [13, 16, 15],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Tepi lidah menyentuh gigi geraham atas.',
    pronunciationTip: 'Ucapkan tebal mantap: "Dho!"',
  },
  {
    index: 15, glyph: 'ط', name: 'Tho', baseSound: 'tho', arabicSpeak: 'طَاء', accentHex: '#f97316',
    dotsQuestion: 'Mana huruf bertongkat dan berperut oval tanpa titik?',
    shapeHint: 'Punya tiang tegak dan perut oval tanpa titik.',
    similarIndices: [16, 13, 21],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menekan kuat pangkal gigi atas.',
    pronunciationTip: 'Ucapkan tebal mantap: "Tho!"',
  },
  {
    index: 16, glyph: 'ظ', name: 'Zho', baseSound: 'zho', arabicSpeak: 'ظَاء', accentHex: '#8b5cf6',
    dotsQuestion: 'Mana huruf serupa Tho yang punya 1 titik di atas?',
    shapeHint: 'Tiang tegak, perut oval, dan 1 titik di atas.',
    similarIndices: [15, 14, 8],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Ujung lidah menyentuh tepi gigi seri atas dengan suara tebal.',
    pronunciationTip: 'Sentuh tepi gigi atas tebal: "Zho!"',
  },
  {
    index: 17, glyph: 'ع', name: '‘Ain', baseSound: 'a', arabicSpeak: 'عَيْن', accentHex: '#10b981',
    dotsQuestion: 'Mana huruf kepala kecil terbuka tanpa titik?',
    shapeHint: 'Seperti angka 3 terbalik tanpa titik.',
    similarIndices: [18, 5, 4],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar jernih dari bagian tengah tenggorokan.',
    pronunciationTip: 'Tekan halus tengah tenggorokan: "‘A!"',
  },
  {
    index: 18, glyph: 'غ', name: 'Ghain', baseSound: 'gha', arabicSpeak: 'غَيْن', accentHex: '#f59e0b',
    dotsQuestion: 'Mana huruf serupa ‘Ain yang punya 1 titik di atas?',
    shapeHint: 'Seperti ‘Ain dengan 1 titik di atas.',
    similarIndices: [17, 6, 19],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar dari bagian atas tenggorokan.',
    pronunciationTip: 'Ucapkan lembut seperti berkumur pelan: "Gha!"',
  },
  {
    index: 19, glyph: 'ف', name: 'Fa', baseSound: 'fa', arabicSpeak: 'فَاء', accentHex: '#06b6d4',
    dotsQuestion: 'Mana huruf berkepala bulat panjang dengan 1 titik di atas?',
    shapeHint: 'Kepala bulat, badan mangkuk, 1 titik di atas.',
    similarIndices: [20, 25, 1],
    makhroj: 'bibir', makhrojTitle: 'Bibir (Asy-Syafatan)',
    makhrojDesc: 'Ujung gigi seri atas menyentuh lembut bibir bawah bagian dalam.',
    pronunciationTip: 'Sentuh bibir bawah dengan gigi atas: "Fa!"',
  },
  {
    index: 20, glyph: 'ق', name: 'Qof', baseSound: 'qo', arabicSpeak: 'قَاف', accentHex: '#ef4444',
    dotsQuestion: 'Mana huruf berkepala bulat mangkuk dengan 2 titik di atas?',
    shapeHint: 'Mangkuk dalam dengan 2 titik di atas.',
    similarIndices: [19, 2, 21],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Pangkal lidah menyentuh langit-langit lunak di belakang.',
    pronunciationTip: 'Ucapkan bulat tebal dari pangkal lidah: "Qo!"',
  },
  {
    index: 21, glyph: 'ك', name: 'Kaf', baseSound: 'ka', arabicSpeak: 'كَاف', accentHex: '#3b82f6',
    dotsQuestion: 'Mana huruf tinggi seperti kursi dengan tanda kecil di dalam?',
    shapeHint: 'Seperti huruf L terbalik berisi tanda kecil.',
    similarIndices: [22, 15, 20],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Pangkal lidah sedikit di depan makhroj Qof.',
    pronunciationTip: 'Ucapkan ringan dan jelas: "Ka!"',
  },
  {
    index: 22, glyph: 'ل', name: 'Lam', baseSound: 'la', arabicSpeak: 'لَام', accentHex: '#eab308',
    dotsQuestion: 'Mana huruf panjang seperti gagang payung tanpa titik?',
    shapeHint: 'Tinggi tegak lalu melengkung di bawah tanpa titik.',
    similarIndices: [0, 21, 24],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Tepi ujung lidah menyentuh gusi gigi seri atas.',
    pronunciationTip: 'Sentuh gusi atas dengan lidah: "La!"',
  },
  {
    index: 23, glyph: 'م', name: 'Mim', baseSound: 'ma', arabicSpeak: 'مِيم', accentHex: '#ec4899',
    dotsQuestion: 'Mana huruf berkepala bulat kecil dengan ekor turun?',
    shapeHint: 'Bulatan kecil dengan ekor lurus ke bawah.',
    similarIndices: [25, 26, 20],
    makhroj: 'bibir', makhrojTitle: 'Bibir (Asy-Syafatan)',
    makhrojDesc: 'Katupkan kedua bibir lembut disertai dengung ringan dari pangkal hidung.',
    pronunciationTip: 'Katupkan bibir lembut: "Ma!"',
    ghunnahTip: true,
  },
  {
    index: 24, glyph: 'ن', name: 'Nun', baseSound: 'na', arabicSpeak: 'نُون', accentHex: '#10b981',
    dotsQuestion: 'Mana huruf mangkuk dalam dengan 1 titik di tengah atas?',
    shapeHint: 'Mangkuk bundar dengan 1 titik tepat di atas tengah.',
    similarIndices: [1, 2, 22],
    makhroj: 'hidung', makhrojTitle: 'Pangkal Hidung (Al-Khaisyum)',
    makhrojDesc: 'Ujung lidah menyentuh gusi atas dan dengungnya keluar lewat pangkal hidung.',
    pronunciationTip: 'Ucapkan jelas dengan dengung lembut: "Na!"',
    ghunnahTip: true,
  },
  {
    index: 25, glyph: 'و', name: 'Wau', baseSound: 'wa', arabicSpeak: 'وَاو', accentHex: '#f97316',
    dotsQuestion: 'Mana huruf berkepala bulat berekor melengkung tanpa titik?',
    shapeHint: 'Bulat di atas dan melengkung ke bawah tanpa titik.',
    similarIndices: [9, 10, 19],
    makhroj: 'bibir', makhrojTitle: 'Bibir (Asy-Syafatan)',
    makhrojDesc: 'Moncongkan kedua bibir ke depan dengan membentuk bulatan.',
    pronunciationTip: 'Bulatkan bibir ke depan: "Wa!"',
  },
  {
    index: 26, glyph: 'هـ', name: 'Ha', baseSound: 'ha', arabicSpeak: 'هَاء', accentHex: '#8b5cf6',
    dotsQuestion: 'Mana huruf berbentuk lingkaran lembut bertumpuk?',
    shapeHint: 'Bentuk bundar berlubang lembut tanpa titik.',
    similarIndices: [23, 27, 5],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar dari pangkal tenggorokan paling bawah.',
    pronunciationTip: 'Hembuskan lega dari bawah tenggorokan: "Ha!"',
  },
  {
    index: 27, glyph: 'ء', name: 'Hamzah', baseSound: 'a', arabicSpeak: 'هَمْزَة', accentHex: '#0ea5e9',
    dotsQuestion: 'Mana huruf kecil melengkung yang bernama Hamzah?',
    shapeHint: 'Bentuk kecil mirip kepala ‘Ain yang mungil.',
    similarIndices: [0, 17, 26],
    makhroj: 'tenggorokan', makhrojTitle: 'Tenggorokan (Al-Halq)',
    makhrojDesc: 'Keluar tegas dari pangkal tenggorokan.',
    pronunciationTip: 'Ucapkan pendek dan tegas: "A!"',
  },
  {
    index: 28, glyph: 'ي', name: 'Ya', baseSound: 'ya', arabicSpeak: 'يَاء', accentHex: '#f59e0b',
    dotsQuestion: 'Mana huruf berkelok mirip bebek dengan 2 titik di bawah?',
    shapeHint: 'Bentuk berkelok dengan 2 titik di bawah.',
    similarIndices: [1, 2, 24],
    makhroj: 'lidah', makhrojTitle: 'Lidah (Al-Lisan)',
    makhrojDesc: 'Tengah lidah diangkat mendekati langit-langit atas.',
    pronunciationTip: 'Ucapkan cerah dari tengah lidah: "Ya!"',
  },
];

export interface StageLetterInfo {
  base: BaseHijaiyahDef;
  displayGlyph: string;
  displayName: string;
  arabicSpeak: string;
  harakat: HarakatKind;
  harakatLabel?: string;
  soundCue: string;
}

const HARAKAT_CYCLE: Array<{ kind: HarakatKind; mark: string; label: string; vowel: string }> = [
  { kind: 'fathah', mark: '\u064E', label: 'Fathah (garis di atas)', vowel: 'a' },
  { kind: 'kasrah', mark: '\u0650', label: 'Kasrah (garis di bawah)', vowel: 'i' },
  { kind: 'dhammah', mark: '\u064F', label: 'Dhammah (waw kecil di atas)', vowel: 'u' },
];

function applyHarakat(base: BaseHijaiyahDef, h: (typeof HARAKAT_CYCLE)[number]): StageLetterInfo {
  const baseChar = base.glyph === 'هـ' ? 'ه' : base.glyph;
  const stem = base.baseSound.endsWith('a')
    ? base.baseSound.slice(0, -1)
    : base.baseSound.endsWith('o')
      ? base.baseSound.slice(0, -1)
      : base.baseSound;
  const sound = base.glyph === 'ا' || base.glyph === 'ء' || base.glyph === 'ع'
    ? h.vowel
    : `${stem}${h.vowel}`;
  const prettyName = sound.charAt(0).toUpperCase() + sound.slice(1);
  return {
    base,
    displayGlyph: `${baseChar}${h.mark}`,
    displayName: prettyName,
    arabicSpeak: `${baseChar}${h.mark}`,
    harakat: h.kind,
    harakatLabel: h.label,
    soundCue: sound,
  };
}

export function getStageLetter(levelId: number, stageIndex: number): StageLetterInfo {
  const idx = ((stageIndex % 29) + 29) % 29;
  const base = HIJAIYAH_29[idx];

  if (levelId === 1) {
    return {
      base,
      displayGlyph: base.glyph,
      displayName: base.name,
      arabicSpeak: base.arabicSpeak,
      harakat: 'none',
      soundCue: base.baseSound,
    };
  }
  if (levelId === 2) {
    const h = HARAKAT_CYCLE[idx % HARAKAT_CYCLE.length];
    return applyHarakat(base, h);
  }
  // Level 3: Makhroj with Fathah so pronunciation is crisp & natural
  return applyHarakat(base, HARAKAT_CYCLE[0]);
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Generates decoy coins placed around the arena so kids genuinely recognize
 * the right Hijaiyah letter & harakat.
 */
export function getStageDecoyLetters(levelId: number, stageIndex: number): StageLetterInfo[] {
  const idx = ((stageIndex % 29) + 29) % 29;
  const base = HIJAIYAH_29[idx];
  const simA = HIJAIYAH_29[base.similarIndices[0] ?? (idx + 1) % 29];
  const simB = HIJAIYAH_29[base.similarIndices[1] ?? (idx + 2) % 29];

  if (levelId === 1) {
    return [
      { base: simA, displayGlyph: simA.glyph, displayName: simA.name, arabicSpeak: simA.arabicSpeak, harakat: 'none', soundCue: simA.baseSound },
      { base: simB, displayGlyph: simB.glyph, displayName: simB.name, arabicSpeak: simB.arabicSpeak, harakat: 'none', soundCue: simB.baseSound },
    ];
  }
  if (levelId === 2) {
    const curH = HARAKAT_CYCLE[idx % 3];
    const diffH1 = HARAKAT_CYCLE[(idx + 1) % 3];
    const diffH2 = HARAKAT_CYCLE[(idx + 2) % 3];
    return [
      applyHarakat(base, diffH1), // Same letter, different harakat!
      applyHarakat(base, diffH2), // Same letter, another harakat!
      applyHarakat(simA, curH),   // Different letter, same harakat!
    ];
  }
  // Level 3: similar shape decoys
  return [
    applyHarakat(simA, HARAKAT_CYCLE[0]),
    applyHarakat(simB, HARAKAT_CYCLE[0]),
  ];
}

/**
 * Builds 2 interactive, child-friendly multiple-choice quiz questions
 * for any of the 87 stages (3 levels x 29 letters).
 */
export function buildStageQuiz(levelId: number, stageIndex: number): QuizQuestion[] {
  const idx = ((stageIndex % 29) + 29) % 29;
  const info = getStageLetter(levelId, idx);
  const base = info.base;
  const simA = HIJAIYAH_29[base.similarIndices[0] ?? (idx + 1) % 29];
  const simB = HIJAIYAH_29[base.similarIndices[1] ?? (idx + 2) % 29];
  const simC = HIJAIYAH_29[base.similarIndices[2] ?? (idx + 3) % 29];
  const nextBase = HIJAIYAH_29[(idx + 1) % 29];
  const seed = levelId * 1000 + idx * 37 + 17;

  if (levelId === 1) {
    // Q1: Shape & dots recognition
    const q1: QuizQuestion = {
      id: `l1-q1-${idx}`,
      prompt: base.dotsQuestion,
      speakText: base.arabicSpeak,
      speakName: base.name,
      options: deterministicShuffle(
        [
          { id: 'c', label: base.glyph, sublabel: base.name, isArabic: true, correct: true },
          { id: 'w1', label: simA.glyph, sublabel: simA.name, isArabic: true, correct: false },
          { id: 'w2', label: simB.glyph, sublabel: simB.name, isArabic: true, correct: false },
        ],
        seed,
      ),
    };

    // Q2: Sequence or Exact Match
    const q2: QuizQuestion =
      idx < 28
        ? {
            id: `l1-q2-${idx}`,
            prompt: `Setelah huruf ${base.glyph} (${base.name}), huruf apa ya?`,
            showGlyph: base.glyph,
            speakText: nextBase.arabicSpeak,
            speakName: nextBase.name,
            options: deterministicShuffle(
              [
                { id: 'c', label: nextBase.glyph, sublabel: nextBase.name, isArabic: true, correct: true },
                { id: 'w1', label: simC.glyph, sublabel: simC.name, isArabic: true, correct: false },
                { id: 'w2', label: HIJAIYAH_29[(idx + 3) % 29].glyph, sublabel: HIJAIYAH_29[(idx + 3) % 29].name, isArabic: true, correct: false },
              ],
              seed + 11,
            ),
          }
        : {
            id: `l1-q2-last`,
            prompt: 'Mana huruf terakhir di Buku Iqra 1 (Ya)?',
            showGlyph: 'ي',
            speakText: base.arabicSpeak,
            speakName: base.name,
            options: deterministicShuffle(
              [
                { id: 'c', label: 'ي', sublabel: 'Ya', isArabic: true, correct: true },
                { id: 'w1', label: 'ب', sublabel: 'Ba', isArabic: true, correct: false },
                { id: 'w2', label: 'ت', sublabel: 'Ta', isArabic: true, correct: false },
              ],
              seed + 13,
            ),
          };
    return [q1, q2];
  }

  if (levelId === 2) {
    const h = HARAKAT_CYCLE[idx % 3];
    const q1: QuizQuestion = {
      id: `l2-q1-${idx}`,
      prompt: `Tanda baca pada huruf ${info.displayGlyph} ini bernama apa?`,
      showGlyph: info.displayGlyph,
      speakText: info.arabicSpeak,
      speakName: info.displayName,
      options: deterministicShuffle(
        HARAKAT_CYCLE.map((opt) => ({
          id: opt.kind,
          label: opt.kind === 'fathah' ? 'Fathah' : opt.kind === 'kasrah' ? 'Kasrah' : 'Dhammah',
          sublabel: opt.kind === 'fathah' ? 'Garis atas' : opt.kind === 'kasrah' ? 'Garis bawah' : 'Waw kecil atas',
          correct: opt.kind === h.kind,
        })),
        seed,
      ),
    };

    const alt1 = applyHarakat(base, HARAKAT_CYCLE[(idx + 1) % 3]);
    const alt2 = applyHarakat(base, HARAKAT_CYCLE[(idx + 2) % 3]);
    const q2: QuizQuestion = {
      id: `l2-q2-${idx}`,
      prompt: `Huruf ${info.displayGlyph} dibaca bagaimana?`,
      showGlyph: info.displayGlyph,
      speakText: info.arabicSpeak,
      speakName: info.displayName,
      options: deterministicShuffle(
        [
          { id: 'c', label: info.displayName, sublabel: `bunyi "${info.soundCue}"`, correct: true },
          { id: 'w1', label: alt1.displayName, sublabel: `bunyi "${alt1.soundCue}"`, correct: false },
          { id: 'w2', label: alt2.displayName, sublabel: `bunyi "${alt2.soundCue}"`, correct: false },
        ],
        seed + 23,
      ),
    };
    return [q1, q2];
  }

  // Level 3: Makhroj Huruf Quiz!
  const allMakhroj: MakhrojKind[] = ['bibir', 'lidah', 'tenggorokan', 'rongga', 'hidung'];
  const wrongM = allMakhroj.filter((m) => m !== base.makhroj);
  const pickedWrong = deterministicShuffle(wrongM, seed + 5).slice(0, 2);

  const q1: QuizQuestion = {
    id: `l3-q1-${idx}`,
    prompt: `Huruf ${info.displayGlyph} (${base.name}) keluar dari mana ya?`,
    showGlyph: info.displayGlyph,
    speakText: info.arabicSpeak,
    speakName: info.displayName,
    showMakhrojDiagram: base.makhroj,
    options: deterministicShuffle(
      [base.makhroj, ...pickedWrong].map((mk) => ({
        id: mk,
        label: MAKHROJ_META[mk].shortLabel,
        sublabel: MAKHROJ_META[mk].arabicTerm,
        makhrojIcon: mk,
        correct: mk === base.makhroj,
      })),
      seed,
    ),
  };

  const q2: QuizQuestion = {
    id: `l3-q2-${idx}`,
    prompt: `Mana huruf yang tempat keluarnya di ${MAKHROJ_META[base.makhroj].shortLabel}?`,
    speakText: info.arabicSpeak,
    speakName: info.displayName,
    options: deterministicShuffle(
      [
        { id: 'c', label: info.displayGlyph, sublabel: base.name, isArabic: true, correct: true },
        ...HIJAIYAH_29.filter((h) => h.makhroj !== base.makhroj)
          .slice((idx * 3) % 8, ((idx * 3) % 8) + 2)
          .map((w, wi) => ({
            id: `w${wi}`,
            label: w.glyph,
            sublabel: w.name,
            isArabic: true,
            correct: false,
          })),
      ],
      seed + 31,
    ),
  };
  return [q1, q2];
}
