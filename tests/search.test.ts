import assert from "node:assert/strict";
import { test } from "node:test";
import { searchMusics } from "@/lib/search";

const musics = [
  { title: "Vim Para Adorar-Te", artist: "Adoração e Adoradores" },
  { title: "A Ele a Glória", artist: "Diante do Trono" },
  { title: "Águas", artist: null },
];
const titles = (term: string) => searchMusics(musics, term).map((m) => m.title);

test("ignora acentos, maiúsculas e espaços nas pontas", () => {
  assert.deepEqual(titles("  GLORIA "), ["A Ele a Glória"]);
});

test("busca também pelo artista", () => {
  assert.deepEqual(titles("adoracao"), ["Vim Para Adorar-Te"]);
});

test("sem termo, devolve tudo em ordem alfabética e preserva a lista", () => {
  assert.deepEqual(titles(""), ["A Ele a Glória", "Águas", "Vim Para Adorar-Te"]);
  assert.equal(musics[0].title, "Vim Para Adorar-Te");
});
