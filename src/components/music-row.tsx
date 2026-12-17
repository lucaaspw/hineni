"use client";

import { memo } from "react";
import {
  ArrowLeftRight,
  Edit,
  Loader2,
  Music,
  Play,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MusicTagBadge } from "@/components/music-tag-badge";

export interface MusicRowData {
  id: string;
  title: string;
  artist?: string;
  externalLink?: string;
  isNewOfWeek?: boolean;
  tags?: string[];
}

interface MusicRowProps<T extends MusicRowData> {
  music: T;
  onView: (music: T) => void;
  onEdit?: (music: T) => void;
  onSwap?: (music: T) => void;
  onDelete?: (music: T) => void;
  loading?: boolean;
  /** Ordem no repertório; sem ela, mostra um ícone de música. */
  position?: number;
  /** Esconde o atalho de ouvir, que continua dentro da música. */
  hideLink?: boolean;
}

/** Linha compacta de música: tocar em qualquer ponto abre a letra e a cifra. */
function MusicRowInner<T extends MusicRowData>({
  music,
  onView,
  onEdit,
  onSwap,
  onDelete,
  loading,
  position,
  hideLink,
}: MusicRowProps<T>) {
  return (
    <li className="group flex items-center pr-2 transition-colors hover:bg-emerald-500/5">
      <button
        type="button"
        onClick={() => onView(music)}
        disabled={loading}
        className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3 text-left"
      >
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            (position ?? <Music className="h-4 w-4" />)
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium">{music.title}</span>
            {music.isNewOfWeek && (
              <Star
                className="h-4 w-4 flex-shrink-0 fill-green-500 text-green-500"
                aria-label="Música nova da semana"
              />
            )}
            {music.tags?.map((tag) => (
              <MusicTagBadge key={tag} tag={tag} />
            ))}
          </span>
          {music.artist && (
            <span className="block truncate text-sm text-muted-foreground">
              {music.artist}
            </span>
          )}
        </span>
      </button>
      {music.externalLink && !hideLink && (
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-11 w-11 p-0 text-muted-foreground"
        >
          <a
            href={music.externalLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Ouvir ${music.title}`}
          >
            <Play className="h-4 w-4 fill-current" />
          </a>
        </Button>
      )}
      {onEdit && (
        <Button
          variant="ghost"
          size="sm"
          className="h-11 w-11 p-0 text-muted-foreground"
          onClick={() => onEdit(music)}
          aria-label={`Editar ${music.title}`}
        >
          <Edit className="h-4 w-4" />
        </Button>
      )}
      {onSwap && (
        <Button
          variant="ghost"
          size="sm"
          className="h-11 w-11 p-0 text-muted-foreground"
          onClick={() => onSwap(music)}
          aria-label={`Trocar ${music.title}`}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size="sm"
          className="h-11 w-11 p-0 text-muted-foreground hover:text-destructive"
          onClick={() => onDelete(music)}
          aria-label={`Excluir ${music.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </li>
  );
}

export const MusicRow = memo(MusicRowInner) as typeof MusicRowInner;

/** Superfície única da lista, com divisórias entre as músicas. */
export function MusicList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
      {children}
    </ul>
  );
}

export function MusicListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Carregando">
      <MusicList>
        {Array.from({ length: rows }, (_, i) => (
          <li
            key={i}
            className="flex animate-pulse items-center gap-4 px-4 py-3"
          >
            <div className="h-10 w-10 rounded-lg bg-muted" />
            <div className="space-y-2">
              <div className="h-4 w-40 rounded bg-muted" />
              <div className="h-3 w-24 rounded bg-muted" />
            </div>
          </li>
        ))}
      </MusicList>
    </div>
  );
}
