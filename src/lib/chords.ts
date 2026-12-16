/**
 * Módulo único de cifras do Hineni.
 *
 * Substitui a lógica duplicada que existia em chord-transposer.ts,
 * chord-processor.ts e music-viewer.tsx (cada um com um regex diferente).
 *
 * Princípios:
 * 1. Só linhas inteiramente compostas de acordes são tratadas como cifra.
 *    Linhas de letra NUNCA são alteradas — isso elimina o bug em que o
 *    artigo "A" de "A graça de Deus" virava "B" ao transpor.
 * 2. A ortografia dos acordes segue o tom de destino (bemóis em F, Bb, Eb…),
 *    em vez de sempre usar sustenidos.
 * 3. extractLyrics preserva as quebras de linha da letra.
 */

const NOTE_TO_PC: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  "E#": 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

/** Tons que se escrevem com bemóis. */
const FLAT_KEYS = new Set([
  "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb",
  "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm", "Abm",
]);

/** Acorde: raiz na frente; o resto é qualidade, podendo terminar em baixo. */
const CHORD_RE = /^([A-G](?:#|b)?)(.+)?$/;

/** Só valida a forma da qualidade: letras de acorde, números, alterações, parênteses e barras. */
const QUALITY_RE = /^[a-zA-Z0-9#b°ø+\-/()]*$/;

/** Um baixo: uma nota só. */
const BASS_RE = /^([A-G](?:#|b)?)$/;


/** Tokens que podem acompanhar acordes numa linha de cifra. */
const ANNOTATION_RE = /^(?:\|+|:+|\/+|-+|%|x\d+|\d+x|\(\d+x\)|N\.?C\.?|~+)$/i;

export interface ParsedChord {
  root: string;
  quality: string;
  bass: string | null;
}

/** Interpreta um token como acorde, ou null se não for. */
export function parseChord(token: string): ParsedChord | null {
  const cleaned = token.replace(/^[|,;]+/g, "").replace(/[|,;]+$/g, "");
  if (!cleaned) return null;

  const match = cleaned.match(CHORD_RE);
  if (!match) return null;

  const root = match[1];
  if (NOTE_TO_PC[root] === undefined) return null;

  const rest = match[2] ?? "";
  if (!QUALITY_RE.test(rest)) return null;

  // O baixo é a parte depois da última barra e só se for uma nota.
  let quality = rest;
  let bass: string | null = null;

  const slash = rest.lastIndexOf("/");
  if (slash >= 0) {
    const candidate = rest.slice(slash + 1);
    const bassMatch = candidate.match(BASS_RE);
    if (bassMatch && NOTE_TO_PC[bassMatch[1]] !== undefined) {
      bass = bassMatch[1];
      quality = rest.slice(0, slash);
    }
  }

  return { root, quality, bass };
}

/** Um token é acorde? */
export function isChordToken(token: string): boolean {
  return parseChord(token) !== null || ANNOTATION_RE.test(token);
}

/**
 * A linha é uma linha de cifra?
 * Exige pelo menos um acorde real e que todo o resto sejam acordes/anotações.
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let chords = 0;
  for (const token of tokens) {
    if (parseChord(token)) {
      chords++;
      continue;
    }
    if (ANNOTATION_RE.test(token)) continue;
    // "C/G" quebrado, pontuação solta, ou qualquer palavra => não é linha de cifra
    return false;
  }

  return chords > 0;
}

/** Prefere bemóis para este tom? */
export function prefersFlats(key: string | null | undefined): boolean {
  if (!key) return false;
  return FLAT_KEYS.has(key.trim());
}

function noteFromPc(pc: number, flats: boolean): string {
  const table = flats ? FLAT_NAMES : SHARP_NAMES;
  return table[((pc % 12) + 12) % 12];
}

/** Semitons de `from` para `to` (0..11). */
export function semitonesBetween(from: string, to: string): number {
  const a = NOTE_TO_PC[from.replace(/m(?!aj)/, "")] ?? NOTE_TO_PC[from];
  const b = NOTE_TO_PC[to.replace(/m(?!aj)/, "")] ?? NOTE_TO_PC[to];
  if (a === undefined || b === undefined) return 0;
  return ((b - a) % 12 + 12) % 12;
}

/** Transpõe um token de acorde. */
function transposeToken(token: string, semitones: number, flats: boolean): string {
  const parsed = parseChord(token);
  if (!parsed) return token; // anotação: mantém

  const prefixMatch = token.match(/^[|,;]+/);
  const suffixMatch = token.match(/[|,;]+$/);
  const prefix = prefixMatch ? prefixMatch[0] : "";
  const suffix = suffixMatch ? suffixMatch[0] : "";

  const rootPc = (NOTE_TO_PC[parsed.root] + semitones + 120) % 12;
  let result = noteFromPc(rootPc, flats) + parsed.quality;

  if (parsed.bass) {
    const bassPc = (NOTE_TO_PC[parsed.bass] + semitones + 120) % 12;
    result += "/" + noteFromPc(bassPc, flats);
  }

  return prefix + result + suffix;
}

/**
 * Transpõe uma cifra por semitons.
 * Só mexe em linhas de cifra, inclusive depois de um título de seção
 * ("[Intro] F C G"); a letra e o próprio título ficam intactos.
 */
export function transposeChordText(
  text: string,
  semitones: number,
  targetKey?: string | null
): string {
  if (!text || semitones === 0) return text;
  const flats = prefersFlats(targetKey);

  return text
    .split("\n")
    .map((line) => {
      const section = line.match(/^\s*\[[^\]]+\]\s*/)?.[0] ?? "";
      const body = line.slice(section.length);
      if (!isChordLine(body)) return line;
      return (
        section +
        body.replace(/\S+/g, (token) => transposeToken(token, semitones, flats))
      );
    })
    .join("\n");
}

/** Apenas a letra: remove as linhas de cifra e preserva o resto. */
export function extractLyricsFromChordText(text: string): string {
  if (!text) return "";

  const kept = text.split("\n").filter((line) => !isChordLine(line));

  return kept
    .join("\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Detecta o tom provável.
 *
 * Heurística: em música de igreja o primeiro e o último acorde costumam ser a
 * tônica. Se coincidirem, esse é o tom. Senão, o acorde mais frequente.
 */
export function detectKey(text: string): string | null {
  if (!text) return null;

  const chords: ParsedChord[] = [];
  for (const line of text.split("\n")) {
    if (!isChordLine(line)) continue;
    for (const token of line.trim().split(/\s+/)) {
      const chord = parseChord(token);
      if (chord) chords.push(chord);
    }
  }

  if (chords.length === 0) return null;

  const counts = new Map<string, number>();
  for (const chord of chords) {
    counts.set(chord.root, (counts.get(chord.root) ?? 0) + 1);
  }

  const first = chords[0];
  const last = chords[chords.length - 1];

  let root: string;
  if (first.root === last.root) {
    root = first.root;
  } else {
    let best = chords[0].root;
    let bestCount = 0;
    for (const [note, count] of counts) {
      if (count > bestCount) {
        best = note;
        bestCount = count;
      }
    }
    root = best;
  }

  const rootChords = chords.filter((c) => c.root === root);
  const minorCount = rootChords.filter((c) => /^m(?!aj)/.test(c.quality)).length;
  const majorCount = rootChords.length - minorCount;
  const isMinor = minorCount > majorCount || (/^m(?!aj)/.test(first.quality) && first.root === root);

  return isMinor ? root + "m" : root;
}

/** Todos os tons oferecidos na interface. */
export const KEY_OPTIONS = [
  "C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B",
  "Am", "Bbm", "Bm", "Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m",
];
