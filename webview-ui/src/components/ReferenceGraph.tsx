import { useEffect, useState, useMemo, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  Background,
  BackgroundVariant,
  Panel,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ReferenceNode } from './ReferenceNode';
import { useElkLayout } from '../hooks/useElkLayout';
import { useFileFilter } from '../hooks/useFileFilter';
import { FileFilterPanel } from './FileFilterPanel';
import type { GraphData, GraphNode } from '../types/messages';

type ReferenceNodeType = Node<GraphNode, 'reference'>;

const nodeTypes = {
  reference: ReferenceNode,
};

interface ReferenceGraphProps {
  data: GraphData | null;
  matchingNodeIds?: string[];
  focusedNodeId?: string | null;
}

function ReferenceGraphInner({ data, matchingNodeIds = [], focusedNodeId }: ReferenceGraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<ReferenceNodeType>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLayouting, setIsLayouting] = useState(false);
  const [hideImports, setHideImports] = useState(false);
  const fileFilter = useFileFilter(data?.nodes || []);
  const { calculateLayout } = useElkLayout();
  const { setCenter, getNode, fitView } = useReactFlow();
  const prevRootIdRef = useRef<string | null>(null);

  const filteredData = useMemo(() => {
    if (!data) {
      return data;
    }
    
    let filtered = data.nodes;
    
    // Apply hideImports filter
    if (hideImports) {
      filtered = filtered.filter(n => !n.isImport);
    }
    
    // Apply file filter (hide mode only)
    if (fileFilter.filterMode === 'hide') {
      filtered = filtered.filter(n => fileFilter.matchingIds.has(n.id));
    }
    
    const nodeIds = new Set(filtered.map(n => n.id));
    const filteredEdges = data.edges.filter(
      e => nodeIds.has(e.source) && nodeIds.has(e.target)
    );
    
    return { nodes: filtered, edges: filteredEdges, rootId: data.rootId };
  }, [data, hideImports, fileFilter.filterMode, fileFilter.matchingIds]);

  useEffect(() => {
    if (!filteredData || filteredData.nodes.length === 0) {
      setNodes([]);
      setEdges([]);
      return;
    }

    const isNewGraph = prevRootIdRef.current !== filteredData.rootId;
    prevRootIdRef.current = filteredData.rootId;

    let cancelled = false;

    async function layout() {
      setIsLayouting(true);
      try {
        const { nodes: layoutedNodes, edges: layoutedEdges } = await calculateLayout(
          filteredData!.nodes,
          filteredData!.edges
        );
        if (!cancelled) {
          setNodes(layoutedNodes);
          setEdges(layoutedEdges);
          if (isNewGraph) {
            requestAnimationFrame(() => fitView({ padding: 0.2 }));
          }
        }
      } catch (err) {
        console.error('Layout failed:', err);
      } finally {
        if (!cancelled) {
          setIsLayouting(false);
        }
      }
    }

    layout();

    return () => {
      cancelled = true;
    };
  }, [filteredData, calculateLayout, setNodes, setEdges, fitView]);

  const styledNodes = useMemo(() => {
    const matchingSet = new Set(matchingNodeIds);
    return nodes.map((node) => ({
      ...node,
      className: [
        matchingSet.has(node.id) ? 'search-match' : '',
        focusedNodeId === node.id ? 'search-focused' : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined,
      style: {
        ...node.style,
        opacity: fileFilter.filterMode === 'dim' && !fileFilter.matchingIds.has(node.id) ? 0.2 : 1,
      },
    }));
  }, [nodes, matchingNodeIds, focusedNodeId, fileFilter.filterMode, fileFilter.matchingIds]);

  useEffect(() => {
    if (focusedNodeId) {
      const node = getNode(focusedNodeId);
      if (node) {
        const x = node.position.x + (node.measured?.width ?? 300) / 2;
        const y = node.position.y + (node.measured?.height ?? 180) / 2;
        setCenter(x, y, { zoom: 1, duration: 300 });
      }
    }
  }, [focusedNodeId, getNode, setCenter]);

  if (!filteredData || filteredData.nodes.length === 0) {
    return (
      <div className="empty-state">
        <span>No reference data</span>
        <span style={{ fontSize: '12px' }}>
          Use "Show Reference Graph" command on a symbol
        </span>
      </div>
    );
  }

  if (isLayouting && nodes.length === 0) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
        <span>Computing layout...</span>
      </div>
    );
  }

  return (
    <ReactFlow
      nodes={styledNodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      minZoom={0.1}
      maxZoom={2}
      proOptions={{ hideAttribution: true }}
    >
      <Panel position="top-left">
        <FileFilterPanel
          includePattern={fileFilter.includePattern}
          excludePattern={fileFilter.excludePattern}
          filterMode={fileFilter.filterMode}
          matchCount={fileFilter.matchingIds.size}
          totalCount={data?.nodes.length || 0}
          hasError={fileFilter.hasError}
          onIncludeChange={fileFilter.setIncludePattern}
          onExcludeChange={fileFilter.setExcludePattern}
          onFilterModeChange={fileFilter.setFilterMode}
        />
        <label className="filter-checkbox">
          <input
            type="checkbox"
            checked={hideImports}
            onChange={(e) => setHideImports(e.target.checked)}
          />
          Hide imports (experimental)
        </label>
      </Panel>
      <Controls />
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
    </ReactFlow>
  );
}

export function ReferenceGraph(props: ReferenceGraphProps) {
  return (
    <ReactFlowProvider>
      <ReferenceGraphInner {...props} />
    </ReactFlowProvider>
  );
}
