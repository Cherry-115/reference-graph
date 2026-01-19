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
    | { type: 'error'; message: string };

export type WebviewMessage =
    | { type: 'openFile'; uri: string; line: number; character: number }
    | { type: 'ready' };
