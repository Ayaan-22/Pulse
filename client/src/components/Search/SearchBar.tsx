import { useState, useRef, useEffect } from "react";
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  AdjustmentsHorizontalIcon,
} from "@heroicons/react/24/outline";

interface SearchBarProps {
  onSearch: (query: string) => void;
  onClose?: () => void;
  initialQuery?: string;
  placeholder?: string;
  showFilters?: boolean;
  onToggleFilters?: () => void;
  autoFocus?: boolean;
  className?: string;
}

/**
 * Modern search bar with enhanced styling and filter toggle
 */
export default function SearchBar({
  onSearch,
  onClose,
  initialQuery = "",
  placeholder = "Search conversations, messages, and media...",
  showFilters = false,
  onToggleFilters,
  autoFocus = false,
  className = "",
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const frame = requestAnimationFrame(() =>
      inputRef.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [autoFocus]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) onSearch(q);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = e.target.value;
    setQuery(newQuery);

    // Real-time search for better UX
    if (newQuery.trim().length >= 2) {
      onSearch(newQuery.trim());
    } else {
      onSearch("");
    }
  };

  const handleClear = () => {
    setQuery("");
    onSearch("");
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`relative pulse-enter ${className}`}
    >
      <div className="flex items-center space-x-2">
        {/* Main search input */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon
              className={`w-5 h-5 transition-colors duration-normal ${
                isFocused ? "text-primary" : "text-text-tertiary"
              }`}
            />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder}
            aria-label={placeholder}
            className={`
              pulse-search-field w-full pl-10 pr-10 py-3 
              bg-surface border border-border rounded-xl
              text-text-primary placeholder-text-tertiary
              focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent
              transition-all duration-normal
              ${isFocused ? "shadow-elevation-2" : "shadow-elevation-1"}
            `}
          />

          {/* Clear button */}
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={handleClear}
              className="absolute inset-y-0 right-0 pr-3 flex items-center pulse-enter"
            >
              <XMarkIcon className="w-4 h-4 text-text-tertiary hover:text-text-primary transition-colors" />
            </button>
          )}
        </div>

        {/* Filter toggle button */}
        {onToggleFilters && (
          <button
            type="button"
            aria-label="Toggle search filters"
            aria-pressed={showFilters}
            onClick={onToggleFilters}
            className={`
              btn-icon
              ${showFilters ? "bg-primary text-white" : "text-text-secondary hover:text-text-primary"}
            `}
          >
            <AdjustmentsHorizontalIcon className="w-5 h-5" />
          </button>
        )}

        {/* Close button */}
        {onClose && (
          <button
            type="button"
            aria-label="Close search"
            onClick={onClose}
            className="btn-icon text-text-secondary hover:text-text-primary"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        )}
      </div>
    </form>
  );
}
