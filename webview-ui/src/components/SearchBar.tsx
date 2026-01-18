import { useEffect, useRef, memo } from 'react';

interface SearchBarProps {
  isOpen: boolean;
  query: string;
  matchCount: number;
  currentMatchIndex: number;
  onQueryChange: (query: string) => void;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
}

export const SearchBar = memo(function SearchBar({
  isOpen,
  query,
  matchCount,
  currentMatchIndex,
  onQueryChange,
  onNext,
  onPrevious,
  onClose,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter') {
      if (e.shiftKey) {
        onPrevious();
      } else {
        onNext();
      }
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="search-bar">
      <input
        ref={inputRef}
        type="text"
        className="search-input"
        placeholder="Search nodes..."
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <span className="search-count">
        {query && matchCount > 0
          ? `${currentMatchIndex + 1}/${matchCount}`
          : query
          ? 'No results'
          : ''}
      </span>
      <button className="search-nav-btn" onClick={onPrevious} disabled={matchCount === 0}>
        ↑
      </button>
      <button className="search-nav-btn" onClick={onNext} disabled={matchCount === 0}>
        ↓
      </button>
      <button className="search-close-btn" onClick={onClose}>
        ✕
      </button>
    </div>
  );
});
