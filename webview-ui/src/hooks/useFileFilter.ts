import { useState, useMemo, useEffect } from 'react';
import { filterNodes, FilterResult } from '../utils/filterNodes';
import type { GraphNode } from '../types/messages';

export interface UseFileFilterReturn {
  includePattern: string;
  excludePattern: string;
  filterMode: 'dim' | 'hide';
  setIncludePattern: (pattern: string) => void;
  setExcludePattern: (pattern: string) => void;
  setFilterMode: (mode: 'dim' | 'hide') => void;
  matchingIds: Set<string>;
  hasError: boolean;
}

export function useFileFilter(nodes: GraphNode[]): UseFileFilterReturn {
  const [includePattern, setIncludePattern] = useState('');
  const [excludePattern, setExcludePattern] = useState('');
  const [filterMode, setFilterMode] = useState<'dim' | 'hide'>('dim');

  const [debouncedIncludePattern, setDebouncedIncludePattern] = useState('');
  const [debouncedExcludePattern, setDebouncedExcludePattern] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedIncludePattern(includePattern);
    }, 300);

    return () => clearTimeout(timer);
  }, [includePattern]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedExcludePattern(excludePattern);
    }, 300);

    return () => clearTimeout(timer);
  }, [excludePattern]);

  const { matchingIds, hasError } = useMemo<FilterResult>(() => {
    return filterNodes(nodes, debouncedIncludePattern, debouncedExcludePattern);
  }, [nodes, debouncedIncludePattern, debouncedExcludePattern]);

  return {
    includePattern,
    excludePattern,
    filterMode,
    setIncludePattern,
    setExcludePattern,
    setFilterMode,
    matchingIds,
    hasError,
  };
}
