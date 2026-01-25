import { useState, useCallback, useEffect, useMemo } from 'react';
import { ReferenceGraph } from './components/ReferenceGraph';
import { SearchBar } from './components/SearchBar';
import { useVSCodeAPI, useVSCodeMessage } from './hooks/useVSCodeAPI';
import type { GraphNode, GraphEdge, EnhancedGraphNode, ExtensionMessage } from './types/messages';

function computeHandleFlags(nodes: GraphNode[], edges: GraphEdge[]): EnhancedGraphNode[] {
  const incomingSet = new Set(edges.map(e => e.target));
  const outgoingSet = new Set(edges.map(e => e.source));
  return nodes.map(n => ({
    ...n,
    hasIncoming: incomingSet.has(n.id),
    hasOutgoing: outgoingSet.has(n.id),
  }));
}

export default function App() {
  const [graphData, setGraphData] = useState<{ nodes: EnhancedGraphNode[]; edges: GraphEdge[]; rootId: string } | null>(null);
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
      case 'graphData': {
        const enhancedNodes = computeHandleFlags(message.data.nodes, message.data.edges);
        setGraphData({ ...message.data, nodes: enhancedNodes });
        setError(null);
        setIsLoading(false);
        break;
      }
      case 'expandedNodes': {
        setGraphData(prev => {
          if (!prev) {return prev;}
          const allNodes = [...prev.nodes, ...message.data.nodes];
          const allEdges = [...prev.edges, ...message.data.edges];
          const expandedNodeId = message.data.edges[0]?.target;
          const updatedNodes = allNodes.map(n =>
            n.id === expandedNodeId ? { ...n, isExpandable: false } : n
          );
          return {
            ...prev,
            nodes: computeHandleFlags(updatedNodes, allEdges),
            edges: allEdges,
          };
        });
        break;
      }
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
