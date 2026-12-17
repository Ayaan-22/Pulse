import { useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "../ui/Input";
import { cn } from "../../utils/classes";

const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY;

interface GifItem {
  id: string;
  images: { fixed_width_small: { url: string }; original: { url: string } };
  title: string;
}

interface GifPickerProps {
  onSelect: (url: string) => void;
  className?: string;
}

export default function GifPicker({ onSelect, className }: GifPickerProps) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!GIPHY_KEY || !q.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=16`,
      );
      const json = await res.json();
      setResults(json.data || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "bg-white dark:bg-slate-800 amoled:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden flex flex-col",
        className,
      )}
    >
      <div className="p-2 border-b border-slate-200 dark:border-slate-700">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500"
              size={16}
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              placeholder="Search GIFs"
              className="pl-8 h-9"
            />
          </div>
          <button
            type="button"
            onClick={search}
            disabled={!GIPHY_KEY || loading}
            className="px-3 rounded-md bg-accent text-white text-sm font-medium disabled:opacity-50"
          >
            Search
          </button>
        </div>
      </div>
      <div className="p-2 min-h-[120px] max-h-48 overflow-y-auto">
        {!GIPHY_KEY && (
          <p className="text-sm text-slate-400 text-center py-6">
            Set VITE_GIPHY_API_KEY in .env to enable GIF search
          </p>
        )}
        {GIPHY_KEY && loading && (
          <div className="flex justify-center py-8">
            <Loader2 size={24} className="animate-spin text-slate-400" />
          </div>
        )}
        {GIPHY_KEY && !loading && results.length > 0 && (
          <div className="grid grid-cols-4 gap-1">
            {results.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelect(g.images.original.url)}
                className="aspect-square rounded overflow-hidden hover:ring-2 ring-accent"
              >
                <img
                  src={g.images.fixed_width_small.url}
                  alt={g.title || "GIF"}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
        {GIPHY_KEY && !loading && q && results.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-6">
            No GIFs found
          </p>
        )}
      </div>
    </div>
  );
}
