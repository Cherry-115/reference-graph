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
const GROUP_MIN_WIDTH = 320;
const GROUP_MIN_HEIGHT = 200;
const GROUP_PADDING = 24;
const GROUP_HEADER_HEIGHT = 28;

type ReferenceNode = Node<GraphNode, 'reference'>;
type GroupNode = Node<GraphNode, 'group'>;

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
    ): Promise<{ nodes: Array<ReferenceNode | GroupNode>; edges: Edge[] }> => {
      if (graphNodes.length === 0) {
        return { nodes: [], edges: [] };
      }

      const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
      const childMap = new Map<string, GraphNode[]>();

      for (const node of graphNodes) {
        if (node.parentId) {
          const list = childMap.get(node.parentId) || [];
          list.push(node);
          childMap.set(node.parentId, list);
        }
      }

      const buildElkNode = (node: GraphNode): ElkNode => {
        if (node.isGroupNode) {
          const children = (childMap.get(node.id) || []).map(buildElkNode);
          return {
            id: node.id,
            width: GROUP_MIN_WIDTH,
            height: GROUP_MIN_HEIGHT,
            children,
            layoutOptions: {
              'elk.nodeSize.constraints': 'MINIMUM_SIZE',
              'elk.padding': `[top=${GROUP_HEADER_HEIGHT + GROUP_PADDING},left=${GROUP_PADDING},bottom=${GROUP_PADDING},right=${GROUP_PADDING}]`,
            },
          };
        }

        return {
          id: node.id,
          width: estimateNodeWidth(node.codeSnippet),
          height: NODE_HEIGHT,
        };
      };

      const topLevelNodes = graphNodes.filter((node) => !node.parentId);
      const elkNodes: ElkNode[] = topLevelNodes.map(buildElkNode);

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

      const layoutedNodes: Array<ReferenceNode | GroupNode> = [];

      const addLayoutedNodes = (elkNode: ElkNode, parentId?: string) => {
        if (elkNode.id === 'root') {
          return;
        }

        const originalNode = nodeMap.get(elkNode.id);
        if (!originalNode) {
          return;
        }

        if (originalNode.isGroupNode) {
          layoutedNodes.push({
            id: elkNode.id,
            type: 'group' as const,
            position: {
              x: elkNode.x || 0,
              y: elkNode.y || 0,
            },
            data: originalNode,
            style: {
              width: elkNode.width || GROUP_MIN_WIDTH,
              height: elkNode.height || GROUP_MIN_HEIGHT,
            },
          });

          for (const child of elkNode.children || []) {
            addLayoutedNodes(child, elkNode.id);
          }
          return;
        }

        layoutedNodes.push({
          id: elkNode.id,
          type: 'reference' as const,
          position: {
            x: elkNode.x || 0,
            y: elkNode.y || 0,
          },
          data: originalNode,
          parentNode: parentId,
          extent: parentId ? 'parent' : undefined,
        });
      };

      for (const child of layoutedGraph.children || []) {
        addLayoutedNodes(child);
      }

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
