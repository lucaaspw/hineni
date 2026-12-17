import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative flex-1">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        placeholder="Buscar por título ou artista..."
        aria-label="Buscar por título ou artista"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-xl bg-card pl-10 text-base dark:bg-card"
      />
    </div>
  );
}
