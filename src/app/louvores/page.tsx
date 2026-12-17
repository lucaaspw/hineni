"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MusicList, MusicListSkeleton, MusicRow } from "@/components/music-row";
import { PageHero } from "@/components/page-hero";
import { SearchInput } from "@/components/search-input";
import { searchMusics } from "@/lib/search";

const MusicViewer = dynamic(
  () => import("@/components/music-viewer").then((m) => m.MusicViewer),
  { ssr: false },
);
const MusicFormDialog = dynamic(
  () => import("@/components/music-form-dialog").then((m) => m.MusicFormDialog),
  { ssr: false },
);

interface Music {
  id: string;
  title: string;
  artist?: string;
  // Na listagem leve (fields=light) a letra e a cifra vêm vazias e são
  // carregadas sob demanda por /api/musics/[id].
  lyrics?: string;
  chords?: string;
  externalLink?: string;
  isNewOfWeek: boolean;
  tags?: string[];
}

// Cache para evitar re-fetch desnecessário (aumentado para 10 minutos)
let musicsCache: Music[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutos

export default function LouvoresPage() {
  const [musics, setMusics] = useState<Music[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedMusic, setSelectedMusic] = useState<Music | null>(null);
  const [loadingMusicId, setLoadingMusicId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [form, setForm] = useState<{ open: boolean; music: Music | null }>({
    open: false,
    music: null,
  });

  /**
   * Busca a música completa (com letra e cifra) e guarda no estado.
   * A listagem é leve, então o corpo vem só quando é preciso.
   */
  const loadFullMusic = useCallback(
    async (id: string, fresh = false): Promise<Music | null> => {
      setLoadingMusicId(id);
      try {
        const response = await fetch(
          // Na edição, ignora o cache para não salvar por cima de texto novo.
          `/api/musics/${id}${fresh ? `?t=${Date.now()}` : ""}`,
        );
        if (!response.ok) {
          toast.error("Não foi possível carregar a letra desta música.");
          return null;
        }
        const full: Music = await response.json();
        setMusics((prev) =>
          prev.map((item) =>
            item.id === full.id ? { ...item, ...full } : item,
          ),
        );
        return full;
      } catch {
        toast.error("Não foi possível carregar a letra desta música.");
        return null;
      } finally {
        setLoadingMusicId(null);
      }
    },
    [],
  );

  const handleViewMusic = useCallback(
    async (music: Music) => {
      const full = music.lyrics ? music : await loadFullMusic(music.id);
      if (full) setSelectedMusic(full);
    },
    [loadFullMusic],
  );

  // Verificar autenticação
  const checkAuth = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/verify");
      if (response.ok) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch {
      setIsAuthenticated(false);
    }
  }, []);

  // Função para abrir modal de edição
  const handleEditMusic = useCallback(
    async (music: Music) => {
      // O formulário precisa de letra e cifra, que a listagem leve não traz.
      // Se falhar, não abre: salvar com campos vazios apagaria a cifra.
      const source = await loadFullMusic(music.id, true);
      if (!source) return;

      setForm({ open: true, music: source });
    },
    [loadFullMusic],
  );

  const handleSaved = useCallback((saved: Music) => {
    musicsCache = null;
    cacheTimestamp = 0;
    setMusics((prev) =>
      prev.map((music) => (music.id === saved.id ? saved : music)),
    );
  }, []);

  // Memoização da função de fetch com cache otimizado
  const fetchMusics = useCallback(async () => {
    const now = Date.now();

    if (musicsCache && now - cacheTimestamp < CACHE_DURATION) {
      setMusics(musicsCache);
      setLoading(false);
      return;
    }

    try {
      // Listagem leve: sem letra/cifra. O corpo vem ao abrir o card.
      const response = await fetch("/api/musics?fields=light");
      if (response.ok) {
        const data = await response.json();
        const sortedData = data;
        musicsCache = sortedData;
        cacheTimestamp = now;
        setMusics(sortedData);
      }
    } catch (error) {
      console.error("Erro ao carregar músicas:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
    fetchMusics();
  }, [checkAuth, fetchMusics]);

  const filteredMusics = useMemo(
    () => searchMusics(musics, searchTerm),
    [searchTerm, musics],
  );

  return (
    <>
      <PageHero
        title="Louvores"
        subtitle={
          loading
            ? ""
            : `${filteredMusics.length} ${filteredMusics.length === 1 ? "música" : "músicas"}`
        }
      >
        <SearchInput value={searchTerm} onChange={setSearchTerm} />
      </PageHero>

      <div className="mx-auto max-w-3xl px-4 py-6">
        {loading ? (
          <MusicListSkeleton rows={10} />
        ) : filteredMusics.length > 0 ? (
          <MusicList>
            {filteredMusics.map((music) => (
              <MusicRow
                key={music.id}
                music={music}
                onView={handleViewMusic}
                onEdit={isAuthenticated ? handleEditMusic : undefined}
                loading={loadingMusicId === music.id}
              />
            ))}
          </MusicList>
        ) : (
          <div className="space-y-3 py-8 text-center">
            <p className="text-muted-foreground">Nenhuma música encontrada.</p>
            {searchTerm && (
              <Button variant="outline" onClick={() => setSearchTerm("")}>
                Limpar busca
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Music Viewer Dialog */}
      <MusicViewer
        music={selectedMusic}
        open={!!selectedMusic}
        onOpenChange={(open) => !open && setSelectedMusic(null)}
      />

      <MusicFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((prev) => ({ ...prev, open }))}
        music={form.music}
        onSaved={handleSaved}
      />
    </>
  );
}
