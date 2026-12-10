import {
  detectKey,
  extractLyricsFromChordText,
  semitonesBetween,
  transposeChordText,
} from "./chords";

export {
  detectKey,
  extractLyricsFromChordText,
  semitonesBetween,
  transposeChordText,
};

export interface ProcessedChordFile {
  chords: string;
  lyrics: string;
  detectedKey: string | null;
  transposed: boolean;
}

/**
 * Processa uma cifra colada ou enviada em .txt.
 *
 * Se `targetKey` for informado e diferente do tom detectado, transpõe — só as
 * linhas de acorde, preservando a letra linha por linha.
 */
export function processChordFile(
  chordText: string,
  targetKey?: string
): ProcessedChordFile {
  if (!chordText.trim()) {
    return { chords: "", lyrics: "", detectedKey: null, transposed: false };
  }

  const detectedKey = detectKey(chordText);
  const lyrics = extractLyricsFromChordText(chordText);

  if (!detectedKey || !targetKey || detectedKey === targetKey) {
    return { chords: chordText, lyrics, detectedKey, transposed: false };
  }

  const semitones = semitonesBetween(detectedKey, targetKey);
  return {
    chords: transposeChordText(chordText, semitones, targetKey),
    lyrics,
    detectedKey,
    transposed: semitones !== 0,
  };
}

/** Tons oferecidos na interface (maiores e menores). */
export const AVAILABLE_KEYS = [
  "C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B",
  "Am", "A#m", "Bbm", "Bm", "Cm", "C#m", "Dm", "D#m", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Abm",
];

/** Compatibilidade: alguns pontos chamavam calculateSemitones. */
export const calculateSemitones = semitonesBetween;
