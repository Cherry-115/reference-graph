import { useState, useCallback, useEffect, useMemo } from 'react';
import { ReferenceGraph } from './components/ReferenceGraph';
import { SearchBar } from './components/SearchBar';
import { useVSCodeAPI, useVSCodeMessage } from './hooks/useVSCodeAPI';
import type { GraphData, ExtensionMessage } from './types/messages';

export default function App() {
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const { postMessage, isInVSCode } = useVSCodeAPI();

  const matchingNodeIds = useMemo(() => {
    if (!graphData || !searchQuery.trim()) {
      return [];
    }
    const query = searchQuery.toLowerCase();
    return graphData.nodes
      .filter((node) => {
        const nameMatch = node.symbolName.toLowerCase().includes(query);
        const pathMatch = node.uri.toLowerCase().includes(query);
        return nameMatch || pathMatch;
      })
      .map((node) => node.id);
  }, [graphData, searchQuery]);

  const handleMessage = useCallback((message: ExtensionMessage) => {
    switch (message.type) {
      case 'graphData':
        setGraphData(message.data);
        setError(null);
        setIsLoading(false);
        break;
      case 'loading':
        setIsLoading(message.loading);
        if (message.loading) {
          setError(null);
        }
        break;
      case 'error':
        setError(message.message);
        setIsLoading(false);
        break;
    }
  }, []);

  useVSCodeMessage(handleMessage);

  useEffect(() => {
    if (isInVSCode) {
      postMessage({ type: 'ready' });
    }
  }, [isInVSCode, postMessage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setCurrentMatchIndex(0);
  }, [searchQuery]);

  const handleSearchNext = useCallback(() => {
    if (matchingNodeIds.length > 0) {
      setCurrentMatchIndex((prev) => (prev + 1) % matchingNodeIds.length);
    }
  }, [matchingNodeIds.length]);

  const handleSearchPrevious = useCallback(() => {
    if (matchingNodeIds.length > 0) {
      setCurrentMatchIndex((prev) => (prev - 1 + matchingNodeIds.length) % matchingNodeIds.length);
    }
  }, [matchingNodeIds.length]);

  const handleSearchClose = useCallback(() => {
    setIsSearchOpen(false);
    setSearchQuery('');
  }, []);

  if (error) {
    return (
      <div className="error-container">
        <span style={{ fontSize: '24px' }}>Error</span>
        <span>{error}</span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
        <span>Building reference graph...</span>
      </div>
    );
  }

  const focusedNodeId = matchingNodeIds[currentMatchIndex] || null;

  return (
    <>
      <SearchBar
        isOpen={isSearchOpen}
        query={searchQuery}
        matchCount={matchingNodeIds.length}
        currentMatchIndex={currentMatchIndex}
        onQueryChange={setSearchQuery}
        onNext={handleSearchNext}
        onPrevious={handleSearchPrevious}
        onClose={handleSearchClose}
      />
      <ReferenceGraph
        data={graphData}
        matchingNodeIds={matchingNodeIds}
        focusedNodeId={focusedNodeId}
      />
    </>
  );
}
