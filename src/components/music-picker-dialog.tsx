"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  fullScreenDialog,
} from "@/components/ui/dialog";
import { SearchInput } from "@/components/search-input";
import { MusicList, MusicRow, type MusicRowData } from "@/components/music-row";
import { searchMusics } from "@/lib/search";

interface MusicPickerDialogProps<T extends MusicRowData> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  musics: T[];
  /** Id da música que está sendo salva; trava a lista enquanto isso. */
  savingId: string | null;
  onPick: (music: T) => void;
}

/** Escolha de música com busca: um toque seleciona e confirma. */
export function MusicPickerDialog<T extends MusicRowData>({
  open,
  onOpenChange,
  title,
  subtitle,
  musics,
  savingId,
  onPick,
}: MusicPickerDialogProps<T>) {
  const [term, setTerm] = useState("");
  const results = useMemo(() => searchMusics(musics, term), [musics, term]);

  useEffect(() => {
    if (open) setTerm("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className={fullScreenDialog}>
        <DialogHeader className="border-b px-4 pb-4 pt-5 sm:px-6">
          <DialogTitle className="pr-10 text-xl">{title}</DialogTitle>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
          <div className="pt-2">
            <SearchInput value={term} onChange={setTerm} />
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:px-6">
          {results.length > 0 ? (
            <MusicList>
              {results.map((music) => (
                <MusicRow
                  key={music.id}
                  music={music}
                  hideLink
                  onView={() => !savingId && onPick(music)}
                  loading={savingId === music.id}
                />
              ))}
            </MusicList>
          ) : (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma música encontrada.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
