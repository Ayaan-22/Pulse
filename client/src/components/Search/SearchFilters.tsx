import {
  FileText,
  Images,
  Layers,
  Link2,
  MessageSquare,
  Video,
} from "lucide-react";

export type SearchFilterType =
  | "all"
  | "text"
  | "media"
  | "video"
  | "file"
  | "link";

const filters = [
  ["all", "All", Layers],
  ["text", "Messages", MessageSquare],
  ["media", "Photos", Images],
  ["video", "Videos", Video],
  ["file", "Files", FileText],
  ["link", "Links", Link2],
] as const;

interface SearchFiltersProps {
  value: SearchFilterType[];
  onChange: (value: SearchFilterType[]) => void;
  isVisible?: boolean;
  className?: string;
}

export default function SearchFilters({
  value,
  onChange,
  isVisible = true,
  className = "",
}: SearchFiltersProps) {
  const toggle = (filter: SearchFilterType) => {
    if (filter === "all") {
      onChange(["all"]);
      return;
    }
    const active = value.filter((item) => item !== "all");
    const next = active.includes(filter)
      ? active.filter((item) => item !== filter)
      : [...active, filter];
    onChange(next.length ? next : ["all"]);
  };

  if (!isVisible) return null;
  return (
    <div
      role="group"
      aria-label="Filter by message type"
      className={"pulse-search-filters pulse-enter " + className}
    >
      {filters.map(([filter, label, Icon]) => (
        <button
          key={filter}
          type="button"
          aria-pressed={value.includes(filter)}
          onClick={() => toggle(filter)}
        >
          <Icon size={15} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
