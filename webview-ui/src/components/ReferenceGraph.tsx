import { useEffect, useState, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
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
  getNodesBounds,
  getViewportForBounds,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';

import { ReferenceNode } from './ReferenceNode';
import { FileGroupNode } from './FileGroupNode';
import { useElkLayout } from '../hooks/useElkLayout';
import { useFileFilter } from '../hooks/useFileFilter';
import { FileFilterPanel } from './FileFilterPanel';
import type { GraphData, GraphNode } from '../types/messages';

type GraphFlowNode = Node<GraphNode, 'reference' | 'group'>;

const nodeTypes = {
  reference: ReferenceNode,
  group: FileGroupNode,
};

interface ReferenceGraphProps {
  data: GraphData | null;
  matchingNodeIds?: string[];
  focusedNodeId?: string | null;
}

function ReferenceGraphInner({ data, matchingNodeIds = [], focusedNodeId }: ReferenceGraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<GraphFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLayouting, setIsLayouting] = useState(false);
  const [hideImports, setHideImports] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const fileFilter = useFileFilter(data?.nodes || []);
  const { calculateLayout } = useElkLayout();
  const { setCenter, getNode, fitView } = useReactFlow();
  const { getNodes } = useReactFlow();
  const prevRootIdRef = useRef<string | null>(null);

  const matchingCount = useMemo(() => {
    if (!data) {
      return 0;
    }
    return data.nodes.filter(n => !n.isGroupNode && fileFilter.matchingIds.has(n.id)).length;
  }, [data, fileFilter.matchingIds]);

  const filteredData = useMemo(() => {
    if (!data) {
      return data;
    }
    
    const groupNodes = data.nodes.filter(n => n.isGroupNode);
    let filteredNodes = data.nodes.filter(n => !n.isGroupNode);

    if (hideImports) {
      filteredNodes = filteredNodes.filter(n => !n.isImport);
    }

    if (fileFilter.filterMode === 'hide') {
      filteredNodes = filteredNodes.filter(n => fileFilter.matchingIds.has(n.id));
    }

    const parentIds = new Set<string>();
    for (const node of filteredNodes) {
      if (node.parentId) {
        parentIds.add(node.parentId);
      }
    }

    const filteredGroups = fileFilter.filterMode === 'hide'
      ? groupNodes.filter(n => n.isRoot || parentIds.has(n.id) || fileFilter.matchingIds.has(n.id))
      : groupNodes;

    const mergedNodes = [...filteredGroups, ...filteredNodes];
    const nodeIds = new Set(mergedNodes.map(n => n.id));
    const filteredEdges = data.edges.filter(
      e => nodeIds.has(e.source) && nodeIds.has(e.target)
    );

    return { nodes: mergedNodes, edges: filteredEdges, rootId: data.rootId };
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
    const parentMatchIds = new Set<string>();

    for (const node of nodes) {
      if (fileFilter.matchingIds.has(node.id) && node.data.parentId) {
        parentMatchIds.add(node.data.parentId);
      }
    }

    return nodes.map((node) => {
      const shouldDim =
        fileFilter.filterMode === 'dim' &&
        !fileFilter.matchingIds.has(node.id) &&
        !(node.data.isGroupNode && parentMatchIds.has(node.id));

      return {
        ...node,
        className: [
          matchingSet.has(node.id) ? 'search-match' : '',
          focusedNodeId === node.id ? 'search-focused' : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined,
        style: {
          ...node.style,
          opacity: shouldDim ? 0.2 : 1,
        },
      };
    });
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

   const handleExport = async () => {
      if (!filteredData || isExporting) {return;}
      
      flushSync(() => setIsExporting(true));
      
      // Yield to browser paint (double RAF ensures paint completes)
      await new Promise(resolve => 
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
     
     try {
      const nodesList = getNodes();
      const nodesBounds = getNodesBounds(nodesList);
      const padding = 100;
      // Use exact node bounds + padding (no minimum constraints)
      const imageWidth = nodesBounds.width + padding * 2;
      const imageHeight = nodesBounds.height + padding * 2;
      
      const viewport = getViewportForBounds(nodesBounds, imageWidth, imageHeight, 0.5, 2, 0);
      
      const controls = document.querySelector('.react-flow__controls') as HTMLElement;
      const background = document.querySelector('.react-flow__background') as HTMLElement;
      
      if (controls) {controls.style.display = 'none';}
      if (background) {background.style.display = 'none';}
      
      const dataUrl = await toPng(
        document.querySelector('.react-flow__viewport') as HTMLElement,
        {
          backgroundColor: 'transparent',
          width: imageWidth,
          height: imageHeight,
          style: {
            width: `${imageWidth}px`,
            height: `${imageHeight}px`,
            transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
          },
        }
      );
      
      if (controls) {controls.style.display = '';}
      if (background) {background.style.display = '';}
      
      postMessage({
        type: 'saveImage',
        imageData: dataUrl,
        filename: `reference-graph-${Date.now()}.png`,
      });
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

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
          matchCount={matchingCount}
          totalCount={data?.nodes.filter(n => !n.isGroupNode).length || 0}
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
       <Panel position="top-right">
         <button
           onClick={handleExport}
           disabled={!filteredData || filteredData.nodes.length === 0 || isLayouting || isExporting}
           style={{
             padding: '8px 12px',
             cursor: isExporting ? 'wait' : 'pointer',
           }}
         >
           {isExporting ? 'Exporting...' : 'Export PNG'}
         </button>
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
