import * as vscode from 'vscode';

export interface HighlightRange {
    line: number;
    startChar: number;
    endChar: number;
}

export interface GraphNode {
    id: string;
    symbolName: string;
    symbolKind: vscode.SymbolKind;
    uri: string;
    line: number;
    character: number;
    codeSnippet: string;
    language: string;
    isRoot: boolean;
    depth: number;
    highlightRange?: HighlightRange;
    isImport: boolean;
    isExpandable: boolean;
}

export interface GraphEdge {
    id: string;
    source: string;
    target: string;
}

export interface GraphData {
    nodes: GraphNode[];
    edges: GraphEdge[];
    rootId: string;
}

export type ExtensionMessage =
    | { type: 'graphData'; data: GraphData }
    | { type: 'loading'; loading: boolean }
    | { type: 'error'; message: string }
    | { type: 'expandedNodes'; data: { nodes: GraphNode[]; edges: GraphEdge[] } };

export type WebviewMessage =
    | { type: 'openFile'; uri: string; line: number; character: number }
    | { type: 'ready' }
    | { type: 'expandNode'; nodeId: string; uri: string; line: number; character: number }
    | { type: 'saveImage'; imageData: string; filename: string };
