"use client";

import React, { useState, useEffect, memo, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  fullScreenDialog,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Play } from "lucide-react";
import { AVAILABLE_KEYS } from "@/lib/chord-processor";
import {
  detectKey,
  isChordLine,
  parseChord,
  semitonesBetween,
  transposeChordText,
} from "@/lib/chords";

interface Music {
  id: string;
  title: string;
  artist?: string;
  // A listagem leve não traz letra/cifra; chegam por /api/musics/[id].
  lyrics?: string;
  chords?: string;
  externalLink?: string;
  isNewOfWeek?: boolean;
  tags?: string[];
}

interface MusicViewerProps {
  music: Music | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FONT_SIZES = [14, 16, 18, 20, 24, 28];
const FONT_STORAGE_KEY = "hineni-viewer-font";

export const MusicViewer = memo(
  ({ music, open, onOpenChange }: MusicViewerProps) => {
    const [activeTab, setActiveTab] = useState("lyrics");
    const [selectedKey, setSelectedKey] = useState<string>("");
    const [fontIndex, setFontIndex] = useState(1);

    // O tamanho escolhido vale para todas as músicas.
    useEffect(() => {
      const saved = Number(localStorage.getItem(FONT_STORAGE_KEY) ?? 1);
      if (FONT_SIZES[saved]) setFontIndex(saved);
    }, []);

    const changeFont = (step: number) => {
      const next = fontIndex + step;
      if (!FONT_SIZES[next]) return;
      setFontIndex(next);
      localStorage.setItem(FONT_STORAGE_KEY, String(next));
    };

    const detectedKey = useMemo(
      () => (music?.chords ? detectKey(music.chords) : null),
      [music?.chords],
    );

    // Cada música abre na letra e no tom original; sem letra, abre na cifra.
    useEffect(() => {
      setActiveTab(
        music && !music.lyrics && music.chords ? "chords" : "lyrics",
      );
      setSelectedKey(detectedKey || "");
    }, [music, detectedKey]);

    const coloredChords = useMemo(() => {
      if (!music?.chords) return null;
      const semitones =
        detectedKey && selectedKey
          ? semitonesBetween(detectedKey, selectedKey)
          : 0;
      return processChordsWithColors(
        semitones
          ? transposeChordText(music.chords, semitones, selectedKey)
          : music.chords,
      );
    }, [music?.chords, selectedKey, detectedKey]);

    if (!music) return null;

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={fullScreenDialog}
          aria-describedby={undefined}
        >
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex min-h-0 flex-1 flex-col"
          >
            <DialogHeader className="gap-0 border-b bg-gradient-to-b from-emerald-500/15 to-transparent px-4 pb-3 pt-5 sm:px-6">
              <DialogTitle className="pr-10 text-xl leading-tight sm:text-2xl">
                {music.title}
              </DialogTitle>
              {music.artist && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {music.artist}
                </p>
              )}

              <div className="mt-4 flex items-center gap-2">
                <TabsList className="grid flex-1 grid-cols-2 rounded-xl p-1 sm:max-w-xs">
                  <TabsTrigger value="lyrics" className="rounded-lg">
                    Letra
                  </TabsTrigger>
                  <TabsTrigger
                    value="chords"
                    className="rounded-lg"
                    disabled={!music.chords}
                  >
                    {music.chords ? "Cifra" : "Sem cifra"}
                  </TabsTrigger>
                </TabsList>
                {music.externalLink && (
                  <Button asChild variant="outline" className="ml-auto h-11">
                    <a
                      href={music.externalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Ouvir
                    </a>
                  </Button>
                )}
              </div>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <TabsContent value="lyrics" className="mt-0">
                {music.lyrics ? (
                  <p
                    className="whitespace-pre-wrap leading-relaxed"
                    style={{ fontSize: FONT_SIZES[fontIndex] }}
                  >
                    {music.lyrics}
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Esta música ainda não possui letra cadastrada.
                  </p>
                )}
              </TabsContent>

              {/* Sem quebra de linha: quebrar desalinha o acorde da sílaba. */}
              <TabsContent value="chords" className="mt-0 overflow-x-auto">
                <pre
                  className="whitespace-pre font-mono leading-relaxed"
                  style={{ fontSize: FONT_SIZES[fontIndex] - 2 }}
                >
                  {coloredChords}
                </pre>
              </TabsContent>
            </div>

            <div className="flex items-center justify-between gap-3 border-t px-4 py-2 sm:px-6">
              {activeTab === "chords" && detectedKey ? (
                <label className="flex items-center gap-2 text-sm">
                  Tom
                  <Select
                    value={selectedKey || detectedKey}
                    onChange={(e) => setSelectedKey(e.target.value)}
                    className="h-11 w-auto min-w-28"
                  >
                    <option value={detectedKey}>
                      {detectedKey} (original)
                    </option>
                    {AVAILABLE_KEYS.filter((key) => key !== detectedKey).map(
                      (key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ),
                    )}
                  </Select>
                </label>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Tamanho do texto
                </span>
              )}
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  className="h-11 w-11 p-0"
                  onClick={() => changeFont(-1)}
                  disabled={fontIndex === 0}
                  aria-label="Diminuir texto"
                >
                  A−
                </Button>
                <Button
                  variant="outline"
                  className="h-11 w-11 p-0 text-lg"
                  onClick={() => changeFont(1)}
                  disabled={fontIndex === FONT_SIZES.length - 1}
                  aria-label="Aumentar texto"
                >
                  A+
                </Button>
              </div>
            </div>
          </Tabs>
        </DialogContent>
      </Dialog>
    );
  },
);

MusicViewer.displayName = "MusicViewer";

// Cor laranja para todos os acordes
const CHORD_COLOR = "#f97316";

/**
 * Colore os acordes da cifra.
 *
 * Usa a mesma identificação de linha de cifra do módulo @/lib/chords, então
 * palavras da letra ("A graça", "E o Seu amor") nunca são pintadas como
 * acorde. Acordes dentro de títulos de seção ("[Intro] C G") continuam
 * coloridos.
 */
function processChordsWithColors(chordsText: string): React.ReactNode[] {
  if (!chordsText) return [];

  const parts: React.ReactNode[] = [];
  let key = 0;

  const colorizeTokens = (text: string): React.ReactNode[] => {
    const nodes: React.ReactNode[] = [];
    for (const piece of text.split(/(\s+)/)) {
      if (parseChord(piece)) {
        nodes.push(
          <span
            key={`chord-${key++}`}
            style={{ color: CHORD_COLOR, fontWeight: 600 }}
          >
            {piece}
          </span>,
        );
      } else {
        nodes.push(piece);
      }
    }
    return nodes;
  };

  const colorize = (line: string): React.ReactNode[] => {
    if (isChordLine(line)) return colorizeTokens(line);

    // Linha de letra: só o marcador de seção pode trazer acordes.
    const section = line.match(/^(\s*\[[^\]]+\]\s*)(.*)$/);
    if (section) {
      return [section[1], ...colorizeTokens(section[2])];
    }

    return [line];
  };

  const lines = chordsText.split("\n");
  lines.forEach((line, index) => {
    colorize(line).forEach((node) => parts.push(node));
    if (index < lines.length - 1) parts.push("\n");
  });

  return parts;
}
