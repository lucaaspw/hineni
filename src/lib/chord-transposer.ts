// Compatibilidade: a lógica de cifras agora vive em ./chords.
// Este arquivo mantém a API antiga (detectOriginalKey / transposeChords) para
// não quebrar imports existentes.
import { detectKey, transposeChordText } from "./chords";

export { detectKey, transposeChordText };

/** Nome antigo de detectKey. */
export function detectOriginalKey(chordsText: string): string | null {
  return detectKey(chordsText);
}

/** Nome antigo de transposeChordText, sem tom de destino (usa sustenidos). */
export function transposeChords(chordsText: string, semitones: number): string {
  return transposeChordText(chordsText, semitones, null);
}
