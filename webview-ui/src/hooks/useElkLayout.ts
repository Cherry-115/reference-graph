import { useCallback } from 'react';
import ELK, { type ElkNode, type ElkExtendedEdge } from 'elkjs/lib/elk.bundled.js';
import type { Node, Edge } from '@xyflow/react';
import type { GraphNode, GraphEdge } from '../types/messages';

const elk = new ELK();

const ELK_OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.layered.cycleBreaking.strategy': 'DEPTH_FIRST',
  'elk.spacing.nodeNode': '60',
  'elk.layered.spacing.nodeNodeBetweenLayers': '100',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.nodePlacement.favorStraightEdges': 'true',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.separateConnectedComponents': 'true',
  'elk.spacing.componentComponent': '80',
};

const NODE_MIN_WIDTH = 280;
const NODE_MAX_WIDTH = 500;
const NODE_HEIGHT = 180;
const CHAR_WIDTH = 7.5;
const NODE_PADDING = 40;

type ReferenceNode = Node<GraphNode, 'reference'>;

function estimateNodeWidth(codeSnippet: string): number {
  const lines = codeSnippet.split('\n');
  const maxLineLength = Math.max(...lines.map((line) => line.length));
  const estimatedWidth = maxLineLength * CHAR_WIDTH + NODE_PADDING;
  return Math.min(NODE_MAX_WIDTH, Math.max(NODE_MIN_WIDTH, estimatedWidth));
}

export function useElkLayout() {
  const calculateLayout = useCallback(
    async (
      graphNodes: GraphNode[],
      graphEdges: GraphEdge[]
    ): Promise<{ nodes: ReferenceNode[]; edges: Edge[] }> => {
      if (graphNodes.length === 0) {
        return { nodes: [], edges: [] };
      }

      const elkNodes: ElkNode[] = graphNodes.map((node) => ({
        id: node.id,
        width: estimateNodeWidth(node.codeSnippet),
        height: NODE_HEIGHT,
      }));

      const elkEdges: ElkExtendedEdge[] = graphEdges.map((edge) => ({
        id: edge.id,
        sources: [edge.source],
        targets: [edge.target],
      }));

      const graph: ElkNode = {
        id: 'root',
        layoutOptions: ELK_OPTIONS,
        children: elkNodes,
        edges: elkEdges,
      };

      const layoutedGraph = await elk.layout(graph);

      const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));

      const layoutedNodes: ReferenceNode[] = (layoutedGraph.children || []).map(
        (elkNode) => {
          const originalNode = nodeMap.get(elkNode.id)!;
          return {
            id: elkNode.id,
            type: 'reference' as const,
            position: {
              x: elkNode.x || 0,
              y: elkNode.y || 0,
            },
            data: originalNode,
          };
        }
      );

      const layoutedEdges: Edge[] = graphEdges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: false,
      }));

      return { nodes: layoutedNodes, edges: layoutedEdges };
    },
    []
  );

  return { calculateLayout };
}
