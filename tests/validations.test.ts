import assert from "node:assert/strict";
import { test } from "node:test";
import { musicEditSchema, musicSchema } from "@/lib/validations";

const base = { title: "Teste", lyrics: "Letra" };

test("editar sem enviar etiquetas não as apaga", () => {
  assert.equal(musicEditSchema.parse({ ...base, id: "1" }).tags, undefined);
});

test("editar mantém as etiquetas enviadas", () => {
  const music = musicEditSchema.parse({ ...base, id: "1", tags: ["Nova"] });
  assert.deepEqual(music.tags, ["Nova"]);
});

test("música nova começa sem etiquetas", () => {
  assert.deepEqual(musicSchema.parse(base).tags, []);
});

test("aceita só links do YouTube ou Spotify", () => {
  const valid = (externalLink: string) =>
    musicSchema.safeParse({ ...base, externalLink }).success;
  assert.equal(valid("https://youtu.be/abc"), true);
  assert.equal(valid(""), true);
  assert.equal(valid("https://example.com"), false);
});
