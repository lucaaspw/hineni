"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  fullScreenDialog,
} from "@/components/ui/dialog";
import { ChordUpload } from "@/components/chord-upload";

export interface EditableMusic {
  id: string;
  title: string;
  artist?: string;
  lyrics?: string;
  chords?: string;
  externalLink?: string;
  isNewOfWeek: boolean;
  tags?: string[];
}

interface MusicFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Música em edição; sem ela, o formulário cadastra uma nova. */
  music: EditableMusic | null;
  onSaved: (music: EditableMusic) => void;
}

const toForm = (music: EditableMusic | null) => ({
  title: music?.title ?? "",
  artist: music?.artist ?? "",
  lyrics: music?.lyrics ?? "",
  chords: music?.chords ?? "",
  externalLink: music?.externalLink ?? "",
  isNewOfWeek: music?.isNewOfWeek ?? false,
});

/** Formulário único de música, usado para cadastrar e para editar. */
export function MusicFormDialog({
  open,
  onOpenChange,
  music,
  onSaved,
}: MusicFormDialogProps) {
  const [form, setForm] = useState(() => toForm(music));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm(toForm(music));
    setError("");
  }, [open, music]);

  // Atualização funcional: o upload de cifra altera cifra e letra em seguida,
  // e com o estado antigo a segunda alteração apagaria a primeira.
  const update = (patch: Partial<ReturnType<typeof toForm>>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/musics", {
        method: music ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        // As tags vão junto para a edição não apagar a etiqueta "Nova".
        body: JSON.stringify(
          music ? { ...form, id: music.id, tags: music.tags ?? [] } : form,
        ),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(
          data.errors?.[0]?.message || data.message || "Erro ao salvar música",
        );
        return;
      }

      onSaved(data);
      onOpenChange(false);
      toast.success(music ? "Música atualizada!" : "Música adicionada!");
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className={fullScreenDialog}
        // Um toque fora não pode descartar o que foi digitado.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="border-b px-4 py-5 sm:px-6">
          <DialogTitle className="pr-10 text-xl">
            {music ? "Editar música" : "Nova música"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="music-title">Título *</Label>
                <Input
                  id="music-title"
                  className="h-11"
                  value={form.title}
                  onChange={(e) => update({ title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="music-artist">Artista</Label>
                <Input
                  id="music-artist"
                  className="h-11"
                  value={form.artist}
                  onChange={(e) => update({ artist: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="music-link">Link do YouTube ou Spotify</Label>
              <Input
                id="music-link"
                className="h-11"
                type="url"
                value={form.externalLink}
                onChange={(e) => update({ externalLink: e.target.value })}
                placeholder="https://"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="music-lyrics">Letra *</Label>
              <Textarea
                id="music-lyrics"
                className="h-56 resize-y"
                value={form.lyrics}
                onChange={(e) => update({ lyrics: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="music-chords">Cifra</Label>
              <ChordUpload
                onChordsChange={(chords) => update({ chords })}
                onLyricsChange={(lyrics) => update({ lyrics })}
                currentChords={form.chords}
              />
              <Textarea
                id="music-chords"
                className="h-56 resize-y font-mono"
                value={form.chords}
                onChange={(e) => update({ chords: e.target.value })}
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="h-5 w-5 accent-emerald-600"
                checked={form.isNewOfWeek}
                onChange={(e) => update({ isNewOfWeek: e.target.checked })}
              />
              Música nova da semana
            </label>
          </div>

          <div className="space-y-3 border-t px-4 py-4 sm:px-6">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 sm:flex-none"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700 sm:flex-none"
                disabled={saving}
              >
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
