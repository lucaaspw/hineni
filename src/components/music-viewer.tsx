"use client";

import React, { useState, useEffect, memo, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Music, FileText, Guitar, X } from "lucide-react";
import { disableBodyScroll, enableBodyScroll, truncateTitle } from "@/lib/utils";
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

export const MusicViewer = memo(
  ({ music, open, onOpenChange }: MusicViewerProps) => {
    const [activeTab, setActiveTab] = useState("lyrics");
    const [selectedKey, setSelectedKey] = useState<string>("");
    const [detectedKey, setDetectedKey] = useState<string | null>(null);

    useEffect(() => {
      let scrollY: number | undefined;

      if (open) {
        scrollY = disableBodyScroll();
      } else {
        enableBodyScroll(scrollY);
      }

      return () => {
        if (open) {
          enableBodyScroll(scrollY);
        }
      };
    }, [open]);

    // Detectar tom original quando a música mudar
    useEffect(() => {
      if (music?.chords) {
        const detected = detectKey(music.chords);
        setDetectedKey(detected);
        setSelectedKey(detected || "");
      } else {
        setDetectedKey(null);
        setSelectedKey("");
      }
    }, [music?.chords]);

    // Processar acordes com cores e transposição
    const coloredChords = useMemo(() => {
      if (!music?.chords) return null;

      let chordsToProcess = music.chords;
      if (
        selectedKey &&
        detectedKey &&
        selectedKey !== detectedKey &&
        selectedKey !== ""
      ) {
        const semitones = semitonesBetween(detectedKey, selectedKey);
        if (semitones !== 0) {
          chordsToProcess = transposeChordText(
            music.chords,
            semitones,
            selectedKey
          );
        }
      }

      return processChordsWithColors(chordsToProcess);
    }, [music?.chords, selectedKey, detectedKey]);

    if (!music) return null;

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="w-full h-full sm:w-auto sm:h-auto sm:max-w-2xl md:max-w-3xl lg:max-w-4xl sm:max-h-[calc(100vh-2rem)] p-0 overflow-hidden"
          showCloseButton={false}
        >
          <DialogHeader className="px-3 sm:px-4 md:px-6 pt-3 sm:pt-4 md:pt-6 pb-2 sm:pb-3 md:pb-4 flex-shrink-0 relative">
            <DialogClose className="absolute inset-0 z-10 flex items-center justify-end p-3 sm:p-4 md:p-6 bg-transparent hover:bg-muted/20 transition-colors rounded-t-lg">
              <div className="bg-background/90 backdrop-blur-sm rounded-full p-2 shadow-lg border">
                <X className="w-4 h-4 sm:w-5 sm:h-5 text-foreground" />
              </div>
            </DialogClose>

            <DialogTitle className="text-base sm:text-lg md:text-xl font-bold text-foreground flex items-center space-x-2 pr-6 sm:pr-8">
              <Music className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-primary" />
              <span className="truncate">{truncateTitle(music.title)}</span>
            </DialogTitle>
            {music.artist && (
              <p className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">
                {music.artist}
              </p>
            )}
          </DialogHeader>

          <div
            className="px-3 sm:py-3 sm:px-4 md:px-6 pb-6 sm:pb-4 md:pb-6 overflow-y-auto flex-1"
            style={{
              maxHeight: "calc(100vh - 120px)",
              height: "calc(100vh - 120px)",
            }}
          >
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="space-y-3 sm:space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger
                  value="lyrics"
                  className="flex items-center space-x-1 sm:space-x-2 text-xs sm:text-sm md:text-base"
                >
                  <FileText className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>Letra</span>
                </TabsTrigger>
                <TabsTrigger
                  value="chords"
                  className="flex items-center space-x-1 sm:space-x-2 text-xs sm:text-sm md:text-base"
                  disabled={!music.chords}
                >
                  <Guitar className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>Cifra</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="lyrics" className="space-y-0">
                <div className="bg-muted/30 rounded-lg py-5 px-2 sm:p-3 md:p-4 lg:p-6">
                  {music.lyrics ? (
                    <pre className="whitespace-pre-wrap text-xs sm:text-sm md:text-base leading-relaxed font-sans text-foreground">
                      {music.lyrics}
                    </pre>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Carregando a letra...
                    </p>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="chords" className="space-y-0">
                {music.chords && (
                  <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                    {detectedKey && (
                      <div className="text-xs sm:text-sm text-muted-foreground">
                        Tom original:{" "}
                        <span className="font-semibold text-foreground">
                          {detectedKey}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 flex-1 sm:flex-initial sm:min-w-[200px]">
                      <Label
                        htmlFor="key-select-viewer"
                        className="text-xs sm:text-sm whitespace-nowrap"
                      >
                        Transpor para:
                      </Label>
                      <Select
                        id="key-select-viewer"
                        value={selectedKey || detectedKey || ""}
                        onChange={(e) => {
                          const newKey = e.target.value;
                          if (newKey === detectedKey || newKey === "") {
                            setSelectedKey(detectedKey || "");
                          } else {
                            setSelectedKey(newKey);
                          }
                        }}
                        className="flex-1"
                      >
                        <option value={detectedKey || ""}>
                          {detectedKey || "Tom original"}
                        </option>
                        {AVAILABLE_KEYS.filter(
                          (key) => key !== detectedKey
                        ).map((key) => (
                          <option key={key} value={key}>
                            {key}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                )}
                {music.chords ? (
                  <div className="bg-muted/30 rounded-lg py-5 px-2 sm:p-3 md:p-4 lg:p-6">
                    <pre className="whitespace-pre-wrap text-xs sm:text-sm md:text-base leading-relaxed font-mono text-foreground">
                      {coloredChords}
                    </pre>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-24 sm:h-32 text-center">
                    <div className="space-y-2 sm:space-y-4">
                      <Guitar className="w-8 h-8 sm:w-12 sm:h-12 text-muted-foreground mx-auto" />
                      <div>
                        <h3 className="text-sm sm:text-lg font-semibold mb-1 sm:mb-2">
                          Cifra não disponível
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Esta música ainda não possui cifra cadastrada.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>
    );
  }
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
          </span>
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
