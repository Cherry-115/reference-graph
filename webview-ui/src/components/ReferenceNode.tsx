import { memo, useCallback, useState } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { CodePreview } from './CodePreview';
import { useVSCodeAPI } from '../hooks/useVSCodeAPI';
import type { EnhancedGraphNode } from '../types/messages';

type ReferenceNodeType = Node<EnhancedGraphNode, 'reference'>;

const SYMBOL_ICONS: Record<number, string> = {
  0: '\u{1F4C1}',
  1: '\u{1F4E6}',
  2: '\u{1F4E6}',
  3: '\u{1F4E6}',
  4: '\u{1F3DB}',
  5: '\u{26A1}',
  6: '\u{1F527}',
  7: '\u{1F4DD}',
  8: '\u{1F3D7}',
  9: '\u{1F522}',
  10: '\u{1F517}',
  11: '\u{0192}',
  12: '\u{1F4A0}',
  13: '\u{1F3B2}',
  14: '\u{1F4C4}',
  15: '\u{0023}',
  16: '\u{2714}',
  17: '\u{1F4CB}',
  18: '\u{1F4E6}',
  19: '\u{1F511}',
  20: '\u{2205}',
  21: '\u{1F4E2}',
  22: '\u{1F4D0}',
  23: '\u{26A0}',
  24: '\u{2795}',
  25: '\u{1F4DD}',
};

function getSymbolIcon(kind: number): string {
  return SYMBOL_ICONS[kind] || '\u{1F4D6}';
}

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

export const ReferenceNode = memo(function ReferenceNode({
  data,
}: NodeProps<ReferenceNodeType>) {
  const { postMessage } = useVSCodeAPI();
  const [isExpanding, setIsExpanding] = useState(false);

  const handleClick = useCallback(() => {
    postMessage({
      type: 'openFile',
      uri: data.uri,
      line: data.line,
      character: data.character,
    });
  }, [data.uri, data.line, data.character, postMessage]);

  const handleExpand = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isExpanding) {return;}
      setIsExpanding(true);
      postMessage({
        type: 'expandNode',
        nodeId: data.id,
        uri: data.uri,
        line: data.line,
        character: data.character,
      });
    },
    [data.id, data.uri, data.line, data.character, postMessage, isExpanding]
  );

  const startLine = Math.max(1, data.line - 2);
  const highlightLineIndex = Math.min(3, data.line);

  const showTopHandle = data.hasIncoming || data.isExpandable;
  const showBottomHandle = data.hasOutgoing && !data.isRoot;

  return (
    <div
      className={`reference-node ${data.isRoot ? 'root' : ''}`}
      onClick={handleClick}
    >
      {showTopHandle ? (
        data.isExpandable && !data.hasIncoming ? (
          <div className="expand-handle-wrapper nodrag" onClick={handleExpand}>
            <Handle type="target" position={Position.Top} isConnectable={false} />
            <span className="expand-label">{isExpanding ? '...' : 'expand'}</span>
          </div>
        ) : (
          <Handle type="target" position={Position.Top} isConnectable={false} />
        )
      ) : null}

      <div className="node-header">
        <span className="icon">{getSymbolIcon(data.symbolKind)}</span>
        <span className="name">{data.symbolName}</span>
      </div>

      <div className="node-location">
        {getRelativePath(data.uri)}:{data.line + 1}
      </div>

      <CodePreview
        code={data.codeSnippet}
        language={data.language}
        startLine={startLine}
        highlightLineIndex={highlightLineIndex}
        highlightRange={data.highlightRange}
      />

      {showBottomHandle ? <Handle type="source" position={Position.Bottom} isConnectable={false} /> : null}
    </div>
  );
});
