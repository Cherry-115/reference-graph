import { memo } from 'react';
import { type NodeProps, type Node } from '@xyflow/react';
import type { GraphNode } from '../types/messages';

type GroupNodeType = Node<GraphNode, 'group'>;

function getRelativePath(uri: string): string {
  try {
    const url = new URL(uri);
    const path = url.pathname;
    const parts = path.split('/');
    return parts.slice(-2).join('/');
  } catch {
    return uri.split('/').slice(-2).join('/');
  }
}

export const FileGroupNode = memo(function FileGroupNode({ data }: NodeProps<GroupNodeType>) {
  return (
    <div className="file-group-node" title={data.uri}>
      <div className="file-group-header">{data.symbolName}</div>
      <div className="file-group-path">{getRelativePath(data.uri)}</div>
    </div>
  );
});
