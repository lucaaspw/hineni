"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { MusicList, MusicListSkeleton, MusicRow } from "@/components/music-row";
import { PageHero } from "@/components/page-hero";
import { normalizePublicRepertoireView } from "@/lib/repertoire-query";
import { getWeekStart } from "@/lib/utils";

const MusicViewer = dynamic(
  () => import("@/components/music-viewer").then((m) => m.MusicViewer),
  { ssr: false },
);

interface Music {
  id: string;
  title: string;
  artist?: string;
  lyrics: string;
  chords?: string;
  externalLink?: string;
  tags?: string[];
}

interface RepertoireItem {
  id: string;
  position: number;
  isManual: boolean;
  music: Music;
}

interface RepertoirePublicView {
  monthNew: RepertoireItem[];
  currentWeek: RepertoireItem[];
}

/** Domingo em que a semana atual (segunda a domingo) termina. */
function currentSundayLabel(): string {
  const sunday = new Date(getWeekStart().getTime() + 6.5 * 24 * 60 * 60 * 1000);
  return sunday.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  });
}

// Cache local: voltar para o início não refaz a busca.
let repertoireCache: RepertoirePublicView | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 10 * 60 * 1000;

export default function Home() {
  const [view, setView] = useState<RepertoirePublicView | null>(null);
  // Calculado no navegador: a página é estática e guardaria a data do build.
  const [sunday, setSunday] = useState("");
  const [failed, setFailed] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState<Music | null>(null);

  const fetchRepertoire = async () => {
    setFailed(false);
    if (repertoireCache && Date.now() - cacheTimestamp < CACHE_DURATION) {
      setView(repertoireCache);
      return;
    }

    try {
      const response = await fetch("/api/repertoire");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = normalizePublicRepertoireView(
        await response.json(),
      ) as unknown as RepertoirePublicView;
      repertoireCache = data;
      cacheTimestamp = Date.now();
      setView(data);
    } catch (error) {
      console.error("Erro ao carregar repertório:", error);
      setFailed(true);
    }
  };

  useEffect(() => {
    setSunday(currentSundayLabel());
    fetchRepertoire();
  }, []);

  const renderList = (
    title: string,
    items: RepertoireItem[],
    numbered: boolean,
  ) =>
    items.length > 0 && (
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <MusicList>
          {items.map((item, index) => (
            <MusicRow
              key={item.id}
              music={item.music}
              onView={setSelectedMusic}
              position={numbered ? index + 1 : undefined}
            />
          ))}
        </MusicList>
      </section>
    );

  return (
    <>
      <PageHero
        title="Repertório da Semana"
        subtitle={sunday && `Domingo, ${sunday}`}
      />

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-6">
        {failed ? (
          <div className="space-y-3">
            <p className="text-muted-foreground">
              Não foi possível carregar o repertório.
            </p>
            <Button variant="outline" onClick={fetchRepertoire}>
              Tentar novamente
            </Button>
          </div>
        ) : !view ? (
          <MusicListSkeleton />
        ) : view.currentWeek.length + view.monthNew.length === 0 ? (
          <p className="text-muted-foreground">
            O repertório desta semana ainda não foi definido.
          </p>
        ) : (
          <>
            {renderList("Esta semana", view.currentWeek, true)}
            {renderList("Músicas novas do mês", view.monthNew, false)}
          </>
        )}
      </div>

      <MusicViewer
        music={selectedMusic}
        open={!!selectedMusic}
        onOpenChange={(open) => !open && setSelectedMusic(null)}
      />
    </>
  );
}
