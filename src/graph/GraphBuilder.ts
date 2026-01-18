import * as vscode from 'vscode';
import { getSymbolAtPosition } from '../symbolUtils';
import { tryPrepareCallHierarchy, getIncomingCalls } from '../callHierarchyProvider';
import { getCodeSnippet, getLanguageFromUri } from './CodeSnippetProvider';
import type { GraphNode, GraphEdge, GraphData, HighlightRange } from './types';

const MAX_DEPTH = 3;
const LINES_BEFORE = 3;

export class GraphBuilder {
    private nodeMap = new Map<string, GraphNode>();
    private edges: GraphEdge[] = [];
    private edgeSet = new Set<string>();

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

        const codeSnippet = await getCodeSnippet(item.uri, snippetLine);
        const language = getLanguageFromUri(item.uri);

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
        };

        this.nodeMap.set(nodeId, node);

        if (depth < MAX_DEPTH) {
            const incomingCalls = await getIncomingCalls(item);

            for (const call of incomingCalls) {
                const callSiteRange = call.fromRanges[0];
                const childId = await this.buildFromCallHierarchy(call.from, depth + 1, false, callSiteRange);
                this.addEdge(childId, nodeId);
            }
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
        const snippetPosition = referenceRange?.start ?? position;
        const nodeId = this.getNodeId(uri, snippetPosition);

        if (this.nodeMap.has(nodeId)) {
            return nodeId;
        }

        const document = await vscode.workspace.openTextDocument(uri);
        const wordRange = document.getWordRangeAtPosition(position);

        if (!wordRange) {
            return null;
        }

        const symbolName = document.getText(wordRange);
        const symbolInfo = await getSymbolAtPosition(uri, position);
        const symbolKind = symbolInfo?.symbol.kind ?? vscode.SymbolKind.Variable;
        const codeSnippet = await getCodeSnippet(uri, snippetPosition.line);
        const language = getLanguageFromUri(uri);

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
        };

        this.nodeMap.set(nodeId, node);

        if (depth < MAX_DEPTH) {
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
                            depth + 1,
                            false,
                            ref.range
                        );

                        if (childId && childId !== nodeId) {
                            this.addEdge(childId, nodeId);
                        }
                    }
                }
            }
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
}
