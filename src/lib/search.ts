/** Remove acentos e maiúsculas: "adoracao" encontra "Adoração". */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Filtra por título ou artista e devolve em ordem alfabética. */
export function searchMusics<
  T extends { title: string; artist?: string | null },
>(musics: T[], term: string): T[] {
  const query = normalizeSearch(term.trim());
  return musics
    .filter(
      (m) =>
        !query ||
        normalizeSearch(`${m.title} ${m.artist ?? ""}`).includes(query),
    )
    .sort((a, b) =>
      a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
    );
}
