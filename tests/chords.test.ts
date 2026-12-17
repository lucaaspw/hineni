import assert from "node:assert/strict";
import { test } from "node:test";
import { detectKey, isChordLine, transposeChordText } from "@/lib/chords";
import { processChordFile } from "@/lib/chord-processor";

test("transpõe os acordes e não mexe na letra", () => {
  assert.equal(
    transposeChordText("C   G\nA graça me alcançou", 2, "D"),
    "D   A\nA graça me alcançou"
  );
});

test("transpõe os acordes depois de um título de seção", () => {
  assert.equal(
    transposeChordText("[Intro] F  C/E  Am", 2, "D"),
    "[Intro] G  D/F#  Bm"
  );
});

test("não transpõe letra nem título de seção", () => {
  const text = "[Refrão]\n[Parte A] E o Seu amor\nE o Seu amor";
  assert.equal(transposeChordText(text, 2, "D"), text);
});

test("diferencia linha de cifra de linha de letra", () => {
  assert.equal(isChordLine("C/E  F  Dm"), true);
  assert.equal(isChordLine("A graça"), false);
});

test("importar cifra separa a letra e mantém os acordes", () => {
  const text = "C        G\nPrimeira linha\nF        C\nSegunda linha";
  const result = processChordFile(text);
  assert.equal(detectKey(text), "C");
  assert.equal(result.chords, text);
  assert.equal(result.lyrics, "Primeira linha\nSegunda linha");
});
