"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Copy, Loader2, LogOut, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MusicList, MusicListSkeleton, MusicRow } from "@/components/music-row";
import { PageHero } from "@/components/page-hero";
import { SearchInput } from "@/components/search-input";
import { MusicPickerDialog } from "@/components/music-picker-dialog";
import { REPERTOIRE_SIZE } from "@/lib/repertoire";
import { formatMonthRepertoireForWhatsApp } from "@/lib/format-repertoire-whatsapp";
import { normalizeMonthRepertoireView } from "@/lib/repertoire-query";
import { searchMusics } from "@/lib/search";
import { getWeekStart } from "@/lib/utils";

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
  // A listagem leve não traz letra/cifra; chegam por /api/musics/[id].
  lyrics?: string;
  chords?: string;
  externalLink?: string;
  isNewOfWeek: boolean;
  tags?: string[];
}

interface RepertoireItem {
  id: string;
  position: number;
  isManual: boolean;
  music: Music;
}

interface RepertoireWeekView {
  weekNumber: number;
  sunday: string;
  weekStart: string;
  items: RepertoireItem[];
}

interface RepertoireMonthView {
  monthNew: RepertoireItem[];
  weeks: RepertoireWeekView[];
}

const EMPTY_REPERTOIRE_VIEW: RepertoireMonthView = { monthNew: [], weeks: [] };

function hasRepertoire(view: RepertoireMonthView): boolean {
  return view.monthNew.length > 0 || view.weeks.some((w) => w.items.length > 0);
}

function updateItemInView(
  view: RepertoireMonthView,
  updatedItem: RepertoireItem,
): RepertoireMonthView {
  return {
    monthNew: view.monthNew.map((item) =>
      item.id === updatedItem.id ? updatedItem : item,
    ),
    weeks: view.weeks.map((week) => ({
      ...week,
      items: week.items.map((item) =>
        item.id === updatedItem.id ? updatedItem : item,
      ),
    })),
  };
}

function removeMusicFromView(
  view: RepertoireMonthView,
  musicId: string,
): RepertoireMonthView {
  return {
    monthNew: view.monthNew.filter((item) => item.music.id !== musicId),
    weeks: view.weeks.map((week) => ({
      ...week,
      items: week.items.filter((item) => item.music.id !== musicId),
    })),
  };
}

function updateMusicInView(
  view: RepertoireMonthView,
  updatedMusic: Music,
): RepertoireMonthView {
  const mapItem = (item: RepertoireItem) =>
    item.music.id === updatedMusic.id ? { ...item, music: updatedMusic } : item;

  return {
    monthNew: view.monthNew.map(mapItem),
    weeks: view.weeks.map((week) => ({
      ...week,
      items: week.items.map(mapItem),
    })),
  };
}

// Cache local para evitar re-fetch desnecessário
let localMusicsCache: Music[] | null = null;
let localRepertoireCache: RepertoireMonthView | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

export default function AdminPage() {
  const [musics, setMusics] = useState<Music[]>([]);
  const [repertoireView, setRepertoireView] = useState<RepertoireMonthView>(
    EMPTY_REPERTOIRE_VIEW,
  );
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMusic, setSelectedMusic] = useState<Music | null>(null);
  const [loadingMusicId, setLoadingMusicId] = useState<string | null>(null);
  const [form, setForm] = useState<{ open: boolean; music: Music | null }>({
    open: false,
    music: null,
  });
  // Escolha de música: trocar um item existente ou adicionar à semana atual.
  const [picker, setPicker] = useState<{
    open: boolean;
    item: RepertoireItem | null;
  }>({ open: false, item: null });
  const [savingPickId, setSavingPickId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const router = useRouter();

  const applyMusics = (next: Music[]) => {
    localMusicsCache = next;
    setMusics(next);
  };

  const applyView = (next: RepertoireMonthView) => {
    localRepertoireCache = next;
    setRepertoireView(next);
  };

  const fetchData = useCallback(async (force = false) => {
    const now = Date.now();

    if (
      !force &&
      localMusicsCache &&
      localRepertoireCache &&
      now - cacheTimestamp < CACHE_DURATION
    ) {
      setMusics(localMusicsCache);
      setRepertoireView(localRepertoireCache);
      setLoading(false);
      return;
    }

    try {
      const [musicsResponse, repertoireResponse] = await Promise.all([
        // Listagem leve; o parâmetro t evita lista antiga do cache da CDN.
        fetch(`/api/musics?fields=light&t=${now}`),
        fetch("/api/repertoire?view=month"),
      ]);
      if (!musicsResponse.ok || !repertoireResponse.ok) throw new Error();

      applyMusics(await musicsResponse.json());
      applyView(
        normalizeMonthRepertoireView(
          await repertoireResponse.json(),
        ) as RepertoireMonthView,
      );
      cacheTimestamp = now;
    } catch {
      toast.error("Não foi possível carregar os dados. Recarregue a página.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/auth/verify");
        if (!response.ok) router.push("/login");
      } catch {
        router.push("/login");
      }
    };
    checkAuth();
    fetchData();
  }, [router, fetchData]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } catch {
      toast.error("Não foi possível sair. Tente novamente.");
    }
  };

  // Letra e cifra atuais, sem cache, para não editar sobre texto antigo.
  const loadFullMusic = async (id: string): Promise<Music | null> => {
    setLoadingMusicId(id);
    try {
      const response = await fetch(`/api/musics/${id}?t=${Date.now()}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch {
      toast.error("Não foi possível carregar esta música.");
      return null;
    } finally {
      setLoadingMusicId(null);
    }
  };

  const handleViewMusic = async (music: Music) => {
    const full = music.lyrics ? music : await loadFullMusic(music.id);
    if (full) setSelectedMusic(full);
  };

  const handleEditMusic = async (music: Music) => {
    const full = await loadFullMusic(music.id);
    if (full) setForm({ open: true, music: full });
  };

  const handleSaved = (saved: Music) => {
    const exists = musics.some((music) => music.id === saved.id);
    applyMusics(
      exists
        ? musics.map((music) => (music.id === saved.id ? saved : music))
        : [saved, ...musics],
    );
    applyView(updateMusicInView(repertoireView, saved));
  };

  const handleDeleteMusic = async (music: Music) => {
    if (!confirm(`Excluir "${music.title}"? Não é possível desfazer.`)) return;

    try {
      const response = await fetch(`/api/musics?id=${music.id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyMusics(musics.filter((item) => item.id !== music.id));
      applyView(removeMusicFromView(repertoireView, music.id));
      toast.success("Música excluída!");
    } catch {
      toast.error("Erro ao excluir música");
    }
  };

  const currentWeekStart = getWeekStart().toISOString();
  const currentWeekItems =
    repertoireView.weeks.find((week) => week.weekStart === currentWeekStart)
      ?.items ?? [];
  const freePosition = Array.from(
    { length: REPERTOIRE_SIZE },
    (_, i) => i + 1,
  ).find((pos) => !currentWeekItems.some((item) => item.position === pos));

  const handlePick = async (music: Music) => {
    const { item } = picker;
    setSavingPickId(music.id);
    try {
      const response = await fetch("/api/repertoire", {
        method: item ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          item
            ? { id: item.id, musicId: music.id }
            : { musicId: music.id, position: freePosition, isManual: true },
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.message || "Erro ao salvar no repertório");
        return;
      }

      if (item) applyView(updateItemInView(repertoireView, data));
      else await fetchData(true);
      setPicker({ open: false, item: null });
      toast.success(item ? "Música trocada!" : "Música adicionada à semana!");
    } catch {
      toast.error("Erro de conexão. Tente novamente.");
    } finally {
      setSavingPickId(null);
    }
  };

  const handleGenerate = async () => {
    if (
      !confirm(
        "Isso vai limpar todo o repertório deste mês e gerar outro: 2 músicas novas + 3 músicas por semana. Continuar?",
      )
    ) {
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch("/api/repertoire/generate", {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.message || "Erro ao gerar repertório");
        return;
      }
      await fetchData(true);
      toast.success(`Repertório gerado: ${result.total} músicas no mês.`);
    } catch {
      toast.error("Erro ao gerar repertório");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyForWhatsApp = async () => {
    const message = formatMonthRepertoireForWhatsApp(
      repertoireView.monthNew,
      repertoireView.weeks,
      { siteUrl: window.location.origin },
    );
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Copiado! Cole no grupo do WhatsApp.");
    } catch {
      toast.error("Não foi possível copiar. Tente novamente.");
    }
  };

  const filteredMusics = useMemo(
    () => searchMusics(musics, searchTerm),
    [musics, searchTerm],
  );

  const pickerMusics = useMemo(() => {
    const used = new Set(
      [
        ...repertoireView.monthNew,
        ...repertoireView.weeks.flatMap((week) => week.items),
      ].map((item) => item.music.id),
    );
    return musics.filter((music) => !used.has(music.id));
  }, [musics, repertoireView]);

  const renderItems = (items: RepertoireItem[]) => (
    <MusicList>
      {items.map((item) => (
        <MusicRow
          key={item.id}
          music={item.music}
          position={item.position}
          onView={handleViewMusic}
          onSwap={() => setPicker({ open: true, item })}
          loading={loadingMusicId === item.music.id}
        />
      ))}
    </MusicList>
  );

  const filled = hasRepertoire(repertoireView);

  return (
    <>
      <PageHero
        title="Administração"
        subtitle="Repertório do mês e biblioteca de músicas"
        action={
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-6">
        {loading ? (
          <MusicListSkeleton rows={8} />
        ) : (
          <Tabs defaultValue="repertoire">
            <TabsList className="grid grid-cols-2 rounded-xl p-1">
              <TabsTrigger value="repertoire" className="rounded-lg">
                Repertório
              </TabsTrigger>
              <TabsTrigger value="musics" className="rounded-lg">
                Músicas ({musics.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="repertoire" className="mt-6 space-y-8">
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button
                  onClick={handleCopyForWhatsApp}
                  disabled={!filled}
                  className="col-span-2 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Copy className="h-4 w-4" />
                  Copiar para WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setPicker({ open: true, item: null })}
                  disabled={!freePosition}
                >
                  <Plus className="h-4 w-4" />
                  {freePosition ? "Adicionar" : "Semana completa"}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleGenerate}
                  disabled={generating}
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  {generating ? "Gerando..." : "Gerar mês"}
                </Button>
              </div>

              {!filled && (
                <p className="py-8 text-center text-muted-foreground">
                  Nenhum repertório neste mês. Toque em “Gerar mês” para montar
                  automaticamente.
                </p>
              )}

              {repertoireView.weeks.map(
                (week) =>
                  week.items.length > 0 && (
                    <section key={week.weekNumber} className="space-y-3">
                      <h2 className="flex items-center gap-2 text-lg font-semibold">
                        {new Date(`${week.sunday}T12:00:00`).toLocaleDateString(
                          "pt-BR",
                          { day: "numeric", month: "long" },
                        )}
                        {week.weekStart === currentWeekStart && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Esta semana
                          </span>
                        )}
                      </h2>
                      {renderItems(week.items)}
                    </section>
                  ),
              )}

              {repertoireView.monthNew.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-lg font-semibold">
                    Músicas novas do mês
                  </h2>
                  {renderItems(repertoireView.monthNew)}
                </section>
              )}
            </TabsContent>

            <TabsContent value="musics" className="mt-6 space-y-4">
              <div className="flex items-center gap-2">
                <SearchInput value={searchTerm} onChange={setSearchTerm} />
                <Button
                  onClick={() => setForm({ open: true, music: null })}
                  className="h-12 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Nova
                </Button>
              </div>

              {filteredMusics.length > 0 ? (
                <MusicList>
                  {filteredMusics.map((music) => (
                    <MusicRow
                      key={music.id}
                      music={music}
                      onView={handleViewMusic}
                      onEdit={handleEditMusic}
                      onDelete={handleDeleteMusic}
                      hideLink
                      loading={loadingMusicId === music.id}
                    />
                  ))}
                </MusicList>
              ) : (
                <p className="py-8 text-center text-muted-foreground">
                  Nenhuma música encontrada.
                </p>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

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

      <MusicPickerDialog
        open={picker.open}
        onOpenChange={(open) => setPicker((prev) => ({ ...prev, open }))}
        title={picker.item ? "Trocar música" : "Adicionar à semana"}
        subtitle={
          picker.item
            ? `No lugar de ${picker.item.music.title}`
            : `Posição ${freePosition ?? ""} desta semana`
        }
        musics={pickerMusics}
        savingId={savingPickId}
        onPick={handlePick}
      />
    </>
  );
}
