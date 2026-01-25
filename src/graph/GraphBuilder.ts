import * as vscode from 'vscode';
import * as path from 'path';
import { getSymbolAtPosition } from '../symbolUtils';
import { tryPrepareCallHierarchy, getIncomingCalls } from '../callHierarchyProvider';
import { getCodeSnippet, getLanguageFromUri } from './CodeSnippetProvider';
import { FileReferenceResolver } from '../fileReferences/FileReferenceResolver';
import type { GraphNode, GraphEdge, GraphData, HighlightRange } from './types';

const MAX_DEPTH = 3;
const LINES_BEFORE = 3;

/**
 * Detect import statements across common languages (experimental).
 * Not 100% language-agnostic, but covers major patterns.
 */
const IMPORT_PATTERNS = [
    /^\s*import\s/,                    // JS/TS/Java: import x from 'y', import java.util.*
    /^\s*import\s*\(/,                 // Dynamic import: import('x')
    /^\s*from\s+\S+\s+import/,         // Python: from x import y
    /^\s*require\s*\(/,                // CommonJS: require('x')
    /^\s*using\s/,                     // C#: using System;
    /^\s*#\s*include\s/,               // C/C++: #include <x>
    /^\s*use\s/,                       // Rust/Perl: use x;
    /^\s*@import\s/,                   // Sass/Less: @import 'x'
];

function isImportLine(lineText: string): boolean {
    return IMPORT_PATTERNS.some(p => p.test(lineText));
}

export class GraphBuilder {
    private nodeMap = new Map<string, GraphNode>();
    private edges: GraphEdge[] = [];
    private edgeSet = new Set<string>();
    private fileRefResolver = new FileReferenceResolver();

    async buildGraph(uri: vscode.Uri, position: vscode.Position): Promise<GraphData> {
        this.nodeMap.clear();
        this.edges = [];
        this.edgeSet.clear();

        const symbolInfo = await getSymbolAtPosition(uri, position);

        if (symbolInfo?.isFunctionLike) {
            const callHierarchyResult = await tryPrepareCallHierarchy(uri, position);

            if (callHierarchyResult.available && callHierarchyResult.items.length > 0) {
                const rootItem = callHierarchyResult.items[0];
                await this.buildFromCallHierarchy(rootItem, 0, true);
                return this.createGraphData();
            }
        }

        await this.buildFromReferences(uri, position, 0, true);
        return this.createGraphData();
    }

    private async buildFromCallHierarchy(
        item: vscode.CallHierarchyItem,
        depth: number,
        isRoot: boolean,
        referenceRange?: vscode.Range
    ): Promise<string> {
        const snippetLine = referenceRange?.start.line ?? item.selectionRange.start.line;
        const nodeId = this.getNodeId(item.uri, new vscode.Position(snippetLine, item.selectionRange.start.character));

        if (this.nodeMap.has(nodeId)) {
            return nodeId;
        }

        const document = await vscode.workspace.openTextDocument(item.uri);
        const codeSnippet = await getCodeSnippet(item.uri, snippetLine);
        const language = getLanguageFromUri(item.uri);
        const lineText = document.lineAt(snippetLine).text;

        let highlightRange: HighlightRange | undefined;
        if (referenceRange) {
            const snippetStartLine = Math.max(0, snippetLine - LINES_BEFORE);
            highlightRange = {
                line: snippetLine - snippetStartLine,
                startChar: referenceRange.start.character,
                endChar: referenceRange.end.character,
            };
        }

        const node: GraphNode = {
            id: nodeId,
            symbolName: item.name,
            symbolKind: item.kind,
            uri: item.uri.toString(),
            line: snippetLine,
            character: referenceRange?.start.character ?? item.selectionRange.start.character,
            codeSnippet,
            language,
            isRoot,
            depth,
            highlightRange,
            isImport: isImportLine(lineText),
            isExpandable: false,
        };

        this.nodeMap.set(nodeId, node);

        const incomingCalls = await getIncomingCalls(item);
        if (depth < MAX_DEPTH) {
            for (const call of incomingCalls) {
                const callSiteRange = call.fromRanges[0];
                const childId = await this.buildFromCallHierarchy(call.from, depth + 1, false, callSiteRange);
                this.addEdge(childId, nodeId);
            }
        } else {
            node.isExpandable = incomingCalls.length > 0;
        }

        return nodeId;
    }

    private async buildFromReferences(
        uri: vscode.Uri,
        position: vscode.Position,
        depth: number,
        isRoot: boolean,
        referenceRange?: vscode.Range
    ): Promise<string | null> {
        const document = await vscode.workspace.openTextDocument(uri);
        const wordRange = document.getWordRangeAtPosition(position);

        if (!wordRange) {
            return null;
        }

        const symbolName = document.getText(wordRange);
        const symbolInfo = await getSymbolAtPosition(uri, position);
        const canonicalPosition = symbolInfo?.symbol.selectionRange.start ?? position;
        const snippetPosition = referenceRange?.start ?? canonicalPosition;
        const nodeId = this.getNodeId(uri, canonicalPosition);

        if (this.nodeMap.has(nodeId)) {
            return nodeId;
        }
        const symbolKind = symbolInfo?.symbol.kind ?? vscode.SymbolKind.Variable;
        const codeSnippet = await getCodeSnippet(uri, snippetPosition.line);
        const language = getLanguageFromUri(uri);
        const lineText = document.lineAt(snippetPosition.line).text;

        let highlightRange: HighlightRange | undefined;
        if (referenceRange) {
            const snippetStartLine = Math.max(0, snippetPosition.line - LINES_BEFORE);
            highlightRange = {
                line: snippetPosition.line - snippetStartLine,
                startChar: referenceRange.start.character,
                endChar: referenceRange.end.character,
            };
        }

        const node: GraphNode = {
            id: nodeId,
            symbolName,
            symbolKind,
            uri: uri.toString(),
            line: snippetPosition.line,
            character: snippetPosition.character,
            codeSnippet,
            language,
            isRoot,
            depth,
            highlightRange,
            isImport: isImportLine(lineText),
            isExpandable: false,
        };

        this.nodeMap.set(nodeId, node);

        const references = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeReferenceProvider',
            uri,
            position
        );

        if (depth < MAX_DEPTH) {
            if (references) {
                for (const ref of references) {
                    const containingSymbol = await this.getContainingSymbol(ref);

                    if (containingSymbol) {
                        const childId = await this.buildFromReferences(
                            ref.uri,
                            containingSymbol.selectionRange.start,
                            depth + 1,
                            false,
                            ref.range
                        );

                        if (childId && childId !== nodeId) {
                            this.addEdge(childId, nodeId);
                        }
                    } else {
                        const childId = await this.createFileNode(ref, depth + 1);
                        if (childId && childId !== nodeId) {
                            this.addEdge(childId, nodeId);
                        }
                    }
                }
            }
        } else {
            node.isExpandable = (references?.length ?? 0) > 0;
        }

        return nodeId;
    }

    private async getContainingSymbol(
        location: vscode.Location
    ): Promise<vscode.DocumentSymbol | undefined> {
        try {
            const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
                'vscode.executeDocumentSymbolProvider',
                location.uri
            );

            if (symbols && symbols.length > 0) {
                return this.findContainingSymbol(symbols, location.range.start);
            }
            return undefined;
        } catch {
            return undefined;
        }
    }

    private findContainingSymbol(
        symbols: vscode.DocumentSymbol[],
        position: vscode.Position
    ): vscode.DocumentSymbol | undefined {
        for (const symbol of symbols) {
            if (symbol.range.contains(position)) {
                const childMatch = this.findContainingSymbol(symbol.children, position);
                if (childMatch) {
                    return childMatch;
                }
                return symbol;
            }
        }
        return undefined;
    }

    private async createFileNode(
        location: vscode.Location,
        depth: number
    ): Promise<string> {
        const fileNodeId = `${location.uri.toString()}:0:0`;

        if (this.nodeMap.has(fileNodeId)) {
            return fileNodeId;
        }

        const document = await vscode.workspace.openTextDocument(location.uri);
        const fileName = path.basename(location.uri.fsPath);
        const codeSnippet = await getCodeSnippet(location.uri, location.range.start.line);
        const language = getLanguageFromUri(location.uri);
        const lineText = document.lineAt(location.range.start.line).text;

        const snippetStartLine = Math.max(0, location.range.start.line - LINES_BEFORE);
        const highlightRange: HighlightRange = {
            line: location.range.start.line - snippetStartLine,
            startChar: location.range.start.character,
            endChar: location.range.end.character,
        };

        const node: GraphNode = {
            id: fileNodeId,
            symbolName: fileName,
            symbolKind: vscode.SymbolKind.File,
            uri: location.uri.toString(),
            line: location.range.start.line,
            character: location.range.start.character,
            codeSnippet,
            language,
            isRoot: false,
            depth,
            highlightRange,
            isImport: isImportLine(lineText),
            isExpandable: false,
        };

        this.nodeMap.set(fileNodeId, node);
        return fileNodeId;
    }

    private getNodeId(uri: vscode.Uri, position: vscode.Position): string {
        return `${uri.toString()}:${position.line}:${position.character}`;
    }

    private addEdge(source: string, target: string): void {
        const edgeKey = `${source}->${target}`;
        if (!this.edgeSet.has(edgeKey)) {
            this.edgeSet.add(edgeKey);
            this.edges.push({
                id: edgeKey,
                source,
                target,
            });
        }
    }

    private createGraphData(): GraphData {
        const nodes = Array.from(this.nodeMap.values());
        const rootNode = nodes.find((n) => n.isRoot);

        return {
            nodes,
            edges: this.edges,
            rootId: rootNode?.id || '',
        };
    }

    async buildFileReferenceGraph(uri: vscode.Uri): Promise<GraphData> {
        this.nodeMap.clear();
        this.edges = [];
        this.edgeSet.clear();

        await this.buildFromFileReferences(uri, 0, true);

        return this.createGraphData();
    }

    private async buildFromFileReferences(
        uri: vscode.Uri,
        depth: number,
        isRoot: boolean,
        referenceRange?: vscode.Range
    ): Promise<string> {
        const snippetLine = referenceRange?.start.line ?? 0;
        const nodeId = isRoot
            ? `${uri.toString()}:0:0`
            : this.getNodeId(uri, referenceRange!.start);

        if (this.nodeMap.has(nodeId)) {
            return nodeId;
        }

        const document = await vscode.workspace.openTextDocument(uri);
        const fileName = path.basename(uri.fsPath);
        const codeSnippet = await getCodeSnippet(uri, snippetLine);
        const language = getLanguageFromUri(uri);
        const lineText = document.lineAt(snippetLine).text;

        let highlightRange: HighlightRange | undefined;
        if (referenceRange) {
            const snippetStartLine = Math.max(0, snippetLine - LINES_BEFORE);
            highlightRange = {
                line: snippetLine - snippetStartLine,
                startChar: referenceRange.start.character,
                endChar: referenceRange.end.character,
            };
        }

        const node: GraphNode = {
            id: nodeId,
            symbolName: fileName,
            symbolKind: vscode.SymbolKind.File,
            uri: uri.toString(),
            line: snippetLine,
            character: referenceRange?.start.character ?? 0,
            codeSnippet,
            language,
            isRoot,
            depth,
            highlightRange,
            isImport: !isRoot && isImportLine(lineText),
            isExpandable: false,
        };

        this.nodeMap.set(nodeId, node);

        const references = await this.fileRefResolver.findFileReferences(uri);
        if (depth < MAX_DEPTH) {
            for (const ref of references) {
                const childId = await this.buildFromFileReferences(
                    ref.uri,
                    depth + 1,
                    false,
                    ref.range
                );
                this.addEdge(childId, nodeId);
            }
        } else {
            node.isExpandable = references.length > 0;
        }

        return nodeId;
    }

    async expandFromNode(
        expandedNodeId: string,
        uri: vscode.Uri,
        position: vscode.Position,
        existingNodeIds: Set<string>
    ): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
        this.nodeMap.clear();
        this.edges = [];
        this.edgeSet.clear();

        const symbolInfo = await getSymbolAtPosition(uri, position);

        if (symbolInfo?.isFunctionLike) {
            const callHierarchyResult = await tryPrepareCallHierarchy(uri, position);
            if (callHierarchyResult.available && callHierarchyResult.items.length > 0) {
                const item = callHierarchyResult.items[0];
                const incomingCalls = await getIncomingCalls(item);

                for (const call of incomingCalls) {
                    const callSiteRange = call.fromRanges[0];
                    const childId = await this.buildFromCallHierarchy(call.from, 0, false, callSiteRange);
                    if (!existingNodeIds.has(childId)) {
                        this.addEdge(childId, expandedNodeId);
                    }
                }
            }
        } else {
            const references = await vscode.commands.executeCommand<vscode.Location[]>(
                'vscode.executeReferenceProvider',
                uri,
                position
            );

            if (references) {
                for (const ref of references) {
                    const containingSymbol = await this.getContainingSymbol(ref);
                    if (containingSymbol) {
                        const childId = await this.buildFromReferences(
                            ref.uri,
                            containingSymbol.selectionRange.start,
                            0,
                            false,
                            ref.range
                        );
                        if (childId && !existingNodeIds.has(childId)) {
                            this.addEdge(childId, expandedNodeId);
                        }
                    }
                }
            }
        }

        const newNodes = Array.from(this.nodeMap.values()).filter(n => !existingNodeIds.has(n.id));
        const newNodeIds = new Set(newNodes.map(n => n.id));
        const newEdges = this.edges.filter(e => newNodeIds.has(e.source) || e.target === expandedNodeId);

        return { nodes: newNodes, edges: newEdges };
    }
}
