"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Upload } from "lucide-react";
import { processChordFile, AVAILABLE_KEYS } from "@/lib/chord-processor";
import { toast } from "sonner";

interface ChordUploadProps {
  onChordsChange: (chords: string) => void;
  onLyricsChange: (lyrics: string) => void;
  currentChords?: string;
}

export function ChordUpload({
  onChordsChange,
  onLyricsChange,
  currentChords = "",
}: ChordUploadProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [detectedKey, setDetectedKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [uploadedText, setUploadedText] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Verificar se é arquivo de texto
    if (!file.type.includes("text") && !file.name.endsWith(".txt")) {
      toast.error("Por favor, selecione um arquivo de texto (.txt)");
      return;
    }

    setIsProcessing(true);
    try {
      const text = await file.text();
      setUploadedText(text);

      // Processar cifra
      const result = processChordFile(text);
      setDetectedKey(result.detectedKey);

      // Se o usuário já selecionou um tom antes do upload, usar esse tom
      // Caso contrário, usar o tom detectado ou o original
      const targetKey = selectedKey || result.detectedKey;

      if (targetKey) {
        if (!selectedKey) {
          setSelectedKey(result.detectedKey || "");
        }
        // Aplicar processamento com o tom selecionado ou detectado
        applyProcessing(text, targetKey);
      } else {
        // Se não detectou tom e não há tom selecionado, usar o texto como está
        onChordsChange(text);
        onLyricsChange(result.lyrics);
        toast.warning(
          "Não foi possível detectar o tom da música automaticamente",
        );
      }
    } catch (error) {
      console.error("Erro ao processar arquivo:", error);
      toast.error("Erro ao processar o arquivo. Tente novamente.");
    } finally {
      setIsProcessing(false);
      // Limpar input para permitir upload do mesmo arquivo novamente
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const applyProcessing = (text: string, targetKey: string) => {
    const result = processChordFile(text, targetKey);
    onChordsChange(result.chords);
    onLyricsChange(result.lyrics);

    if (result.transposed) {
      toast.success(
        `Cifra transposta de ${result.detectedKey} para ${targetKey}`,
      );
    } else {
      toast.success("Cifra processada com sucesso!");
    }
  };

  const handleKeyChange = (newKey: string) => {
    if (!newKey) {
      setSelectedKey("");
      return;
    }

    if (!uploadedText) {
      // Se não há texto carregado, processar o texto atual dos campos
      if (currentChords) {
        const result = processChordFile(currentChords, newKey);
        onChordsChange(result.chords);
        if (result.transposed && result.detectedKey) {
          toast.success(
            `Cifra transposta de ${result.detectedKey} para ${newKey}`,
          );
        } else if (!result.detectedKey) {
          toast.warning(
            "Não foi possível detectar o tom original. A transposição pode não estar correta.",
          );
        }
      }
      setSelectedKey(newKey);
      return;
    }

    setSelectedKey(newKey);
    applyProcessing(uploadedText, newKey);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,text/plain"
        onChange={handleFileUpload}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => fileInputRef.current?.click()}
        disabled={isProcessing}
      >
        <Upload className="h-4 w-4" />
        {isProcessing ? "Processando..." : "Importar .txt"}
      </Button>
      <Select
        aria-label="Transpor cifra para o tom"
        value={selectedKey || detectedKey || ""}
        onChange={(e) => handleKeyChange(e.target.value)}
        className="h-11 w-auto min-w-40"
      >
        <option value="">Transpor para...</option>
        {AVAILABLE_KEYS.map((key) => (
          <option key={key} value={key}>
            Tom {key}
          </option>
        ))}
      </Select>
    </div>
  );
}
