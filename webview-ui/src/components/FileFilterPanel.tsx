interface FileFilterPanelProps {
  includePattern: string;
  excludePattern: string;
  filterMode: 'dim' | 'hide';
  matchCount: number;
  totalCount: number;
  hasError: boolean;
  onIncludeChange: (pattern: string) => void;
  onExcludeChange: (pattern: string) => void;
  onFilterModeChange: (mode: 'dim' | 'hide') => void;
}

export function FileFilterPanel({
  includePattern,
  excludePattern,
  filterMode,
  matchCount,
  totalCount,
  hasError,
  onIncludeChange,
  onExcludeChange,
  onFilterModeChange,
}: FileFilterPanelProps) {
  return (
    <div className="filter-panel">
      <label className="filter-label">
        Files to include
        <input
          type="text"
          className={`filter-input ${hasError ? 'filter-error' : ''}`}
          placeholder="e.g., src/**/*.ts"
          value={includePattern}
          onChange={(e) => onIncludeChange(e.target.value)}
        />
      </label>

      <label className="filter-label">
        Files to exclude
        <input
          type="text"
          className={`filter-input ${hasError ? 'filter-error' : ''}`}
          placeholder="e.g., **/node_modules/**"
          value={excludePattern}
          onChange={(e) => onExcludeChange(e.target.value)}
        />
      </label>

      <label className="filter-checkbox">
        <input
          type="checkbox"
          checked={filterMode === 'hide'}
          onChange={(e) => onFilterModeChange(e.target.checked ? 'hide' : 'dim')}
        />
        Hide filtered nodes
      </label>

      <div className="filter-count">
        Showing {matchCount} of {totalCount} nodes
      </div>
    </div>
  );
}
