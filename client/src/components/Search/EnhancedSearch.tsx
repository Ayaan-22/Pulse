import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useChatStore } from '../../store/useChatStore';
import SearchBar from './SearchBar';
import SearchFilters, { type SearchFilterType } from './SearchFilters';
import SearchResults, { type SearchResultMessage } from './SearchResults';
import { 
  MagnifyingGlassIcon, 
  FunnelIcon
} from '@heroicons/react/24/outline';

interface EnhancedSearchProps {
  onSearch?: (query: string, filters: SearchFilterType[]) => void;
  onClose?: () => void;
  onResultClick?: (result: SearchResultMessage) => void;
  className?: string;
}

/**
 * Enhanced search interface with filters, advanced options, and drag-and-drop support
 */
export default function EnhancedSearch({ 
  onSearch, 
  onClose, 
  onResultClick,
  className = '' 
}: EnhancedSearchProps) {
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilters, setActiveFilters] = useState<SearchFilterType[]>(['all']);
  const [isSearching, setIsSearching] = useState(false);
  
  const { searchMessages, searchResults, clearSearch } = useChatStore();
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const performSearch = useCallback(async (searchQuery: string, filters: SearchFilterType[]) => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    
    try {
      // Convert filters to API format
      const filterTypes = filters.includes('all') ? undefined : filters.join(',');
      
      await searchMessages(searchQuery, filterTypes);
      onSearch?.(searchQuery, filters);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  }, [onSearch, searchMessages]);

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (query.trim().length >= 2) {
        performSearch(query, activeFilters);
      } else if (query.trim().length === 0) {
        clearSearch();
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query, activeFilters, performSearch, clearSearch]);


  const handleSearch = (searchQuery: string) => {
    setQuery(searchQuery);
  };

  const handleFilterChange = (filters: SearchFilterType[]) => {
    setActiveFilters(filters);
  };

  const handleResultClick = (result: SearchResultMessage) => {
    onResultClick?.(result);
    // You could also navigate to the conversation here
    console.log('Search result clicked:', result);
  };

  const getFilterSummary = () => {
    if (activeFilters.includes('all')) {
      return 'All types';
    }
    
    if (activeFilters.length === 1) {
      const filter = activeFilters[0];
      switch (filter) {
        case 'text': return 'Messages only';
        case 'media': return 'Photos only';
        case 'video': return 'Videos only';
        case 'file': return 'Files only';
        case 'link': return 'Links only';
        default: return 'Filtered';
      }
    }
    
    return `${activeFilters.length} types selected`;
  };

  return (
    <motion.div
      ref={searchContainerRef}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`bg-surface border border-border rounded-xl shadow-elevation-2 overflow-hidden ${className}`}
    >
      {/* Search header */}
      <div className="p-4 border-b border-border">
        <SearchBar
          onSearch={handleSearch}
          onClose={onClose}
          initialQuery={query}
          placeholder="Search conversations, messages, and media..."
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          autoFocus={true}
        />

        {/* Filter summary */}
        {!showFilters && !activeFilters.includes('all') && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-3 flex items-center justify-between"
          >
            <div className="flex items-center space-x-2">
              <FunnelIcon className="w-4 h-4 text-text-tertiary" />
              <span className="text-caption text-text-secondary">
                {getFilterSummary()}
              </span>
            </div>
            <button
              onClick={() => setActiveFilters(['all'])}
              className="text-caption text-primary hover:text-primary-600 transition-colors"
            >
              Clear filters
            </button>
          </motion.div>
        )}
      </div>

      {/* Search filters */}
      <SearchFilters
        value={activeFilters}
        onChange={handleFilterChange}
        isVisible={showFilters}
      />

      {/* Search results */}
      <div className="min-h-[200px] max-h-[500px]">
        {query.trim().length >= 2 ? (
          <SearchResults
            results={searchResults}
            query={query}
            onResultClick={handleResultClick}
            isLoading={isSearching}
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 bg-surface-variant rounded-full flex items-center justify-center mb-4">
              <MagnifyingGlassIcon className="w-8 h-8 text-text-tertiary" />
            </div>
            <h3 className="text-body-large font-medium text-text-primary mb-2">
              Search your conversations
            </h3>
            <p className="text-body text-text-secondary max-w-sm">
              Type at least 2 characters to search through messages, media, files, and links.
            </p>
            
            {/* Quick search suggestions */}
            <div className="mt-6 flex flex-wrap gap-2 justify-center">
              {['photos', 'files', 'links', 'today'].map((suggestion) => (
                <motion.button
                  key={suggestion}
                  onClick={() => setQuery(suggestion)}
                  className="px-3 py-1.5 bg-surface-variant hover:bg-surface-hover rounded-full text-caption text-text-secondary hover:text-text-primary transition-colors"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {suggestion}
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

/**
 * Search trigger button component with enhanced styling
 */
interface SearchTriggerProps {
  onClick?: () => void;
  className?: string;
}

export function SearchTrigger({ onClick, className = '' }: SearchTriggerProps) {
  return (
    <motion.button
      className={`
        flex items-center space-x-3 w-full px-4 py-3 text-left 
        bg-surface-variant hover:bg-surface-hover rounded-xl 
        transition-all duration-normal group
        ${className}
      `}
      onClick={onClick}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
    >
      <div className="p-2 bg-surface rounded-lg group-hover:bg-primary group-hover:text-white transition-colors">
        <MagnifyingGlassIcon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-body font-medium text-text-primary group-hover:text-text-primary">
          Search conversations
        </p>
        <p className="text-caption text-text-tertiary">
          Messages, media, files, and more
        </p>
      </div>
      <div className="text-caption text-text-tertiary bg-surface px-2 py-1 rounded-md">
        ⌘K
      </div>
    </motion.button>
  );
}

/**
 * Compact search trigger for mobile/small spaces
 */
interface CompactSearchTriggerProps {
  onClick?: () => void;
  className?: string;
}

export function CompactSearchTrigger({ onClick, className = '' }: CompactSearchTriggerProps) {
  return (
    <motion.button
      className={`
        flex items-center justify-center w-10 h-10 
        bg-surface-variant hover:bg-surface-hover rounded-lg 
        transition-colors duration-normal
        ${className}
      `}
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      <MagnifyingGlassIcon className="w-5 h-5 text-text-secondary" />
    </motion.button>
  );
}