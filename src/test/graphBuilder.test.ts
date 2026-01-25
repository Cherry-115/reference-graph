import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import { GraphBuilder } from '../graph/GraphBuilder';
import type { GraphNode } from '../graph/types';

const fixturesPath = path.join(__dirname, '..', '..', 'src', 'test', 'fixtures', 'symbol-references');

interface SimplifiedNode {
    name: string;
    kind: number;
    isRoot: boolean;
    depth: number;
    isImport: boolean;
    isExpandable: boolean;
}

function simplifyNode(node: GraphNode): SimplifiedNode {
    return {
        name: node.symbolName,
        kind: node.symbolKind,
        isRoot: node.isRoot,
        depth: node.depth,
        isImport: node.isImport,
        isExpandable: node.isExpandable,
    };
}

function sortNodes(nodes: SimplifiedNode[]): SimplifiedNode[] {
    return [...nodes].sort((a, b) =>
        a.depth - b.depth || a.name.localeCompare(b.name) || a.kind - b.kind
    );
}

async function waitForTypeScript(): Promise<void> {
    const tsExtension = vscode.extensions.getExtension('vscode.typescript-language-features');
    if (tsExtension && !tsExtension.isActive) {
        await tsExtension.activate();
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
}

async function findSymbolPosition(
    uri: vscode.Uri,
    symbolName: string,
    charOffset: number = 0
): Promise<vscode.Position | undefined> {
    const document = await vscode.workspace.openTextDocument(uri);
    const text = document.getText();
    const index = text.indexOf(symbolName);
    if (index === -1) {
        return undefined;
    }
    return document.positionAt(index + charOffset);
}

suite('GraphBuilder Test Suite', function () {
    this.timeout(30000);

    let graphBuilder: GraphBuilder;

    suiteSetup(async () => {
        await waitForTypeScript();

        const configUri = vscode.Uri.file(path.join(fixturesPath, 'config.ts'));
        const utilsUri = vscode.Uri.file(path.join(fixturesPath, 'utils.ts'));
        const serviceUri = vscode.Uri.file(path.join(fixturesPath, 'service.ts'));
        await vscode.workspace.openTextDocument(configUri);
        await vscode.workspace.openTextDocument(utilsUri);
        await vscode.workspace.openTextDocument(serviceUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    setup(() => {
        graphBuilder = new GraphBuilder();
    });

    test('graph is consistent regardless of cursor position within symbol', async () => {
        const configUri = vscode.Uri.file(path.join(fixturesPath, 'config.ts'));

        const positionStart = await findSymbolPosition(configUri, 'API_BASE_URL', 0);
        const positionMiddle = await findSymbolPosition(configUri, 'API_BASE_URL', 5);
        const positionEnd = await findSymbolPosition(configUri, 'API_BASE_URL', 11);
        assert.ok(positionStart && positionMiddle && positionEnd, 'Positions not found');

        const graphBuilder1 = new GraphBuilder();
        const graphBuilder2 = new GraphBuilder();
        const graphBuilder3 = new GraphBuilder();

        const graphFromStart = await graphBuilder1.buildGraph(configUri, positionStart);
        const graphFromMiddle = await graphBuilder2.buildGraph(configUri, positionMiddle);
        const graphFromEnd = await graphBuilder3.buildGraph(configUri, positionEnd);

        const nodesFromStart = sortNodes(graphFromStart.nodes.map(simplifyNode));
        const nodesFromMiddle = sortNodes(graphFromMiddle.nodes.map(simplifyNode));
        const nodesFromEnd = sortNodes(graphFromEnd.nodes.map(simplifyNode));

        assert.deepStrictEqual(nodesFromStart, nodesFromMiddle, 'Start vs Middle mismatch');
        assert.deepStrictEqual(nodesFromMiddle, nodesFromEnd, 'Middle vs End mismatch');
    });

    test('graph structure - hideImports OFF (all nodes)', async () => {
        const configUri = vscode.Uri.file(path.join(fixturesPath, 'config.ts'));
        const position = await findSymbolPosition(configUri, 'API_BASE_URL', 5);
        assert.ok(position, 'API_BASE_URL symbol not found');

        const graphData = await graphBuilder.buildGraph(configUri, position);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedNode[] = sortNodes([
            { name: 'API_BASE_URL', kind: vscode.SymbolKind.Variable, isRoot: true, depth: 0, isImport: false, isExpandable: false },
            { name: 'utils.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true, isExpandable: false },
            { name: 'fullUrl', kind: vscode.SymbolKind.Variable, isRoot: false, depth: 1, isImport: false, isExpandable: false },
            { name: 'getApiUrl', kind: vscode.SymbolKind.Function, isRoot: false, depth: 1, isImport: false, isExpandable: false },
            { name: 'service.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 2, isImport: true, isExpandable: false },
            { name: 'baseUrl', kind: vscode.SymbolKind.Property, isRoot: false, depth: 2, isImport: false, isExpandable: false },
            { name: 'url', kind: vscode.SymbolKind.Variable, isRoot: false, depth: 2, isImport: false, isExpandable: false },
            { name: 'get', kind: vscode.SymbolKind.Method, isRoot: false, depth: 3, isImport: false, isExpandable: true },
            { name: 'fetchUsers', kind: vscode.SymbolKind.Function, isRoot: false, depth: 3, isImport: false, isExpandable: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('graph structure - hideImports ON (filtered nodes)', async () => {
        const configUri = vscode.Uri.file(path.join(fixturesPath, 'config.ts'));
        const position = await findSymbolPosition(configUri, 'API_BASE_URL', 7);
        assert.ok(position, 'API_BASE_URL symbol not found');

        const graphData = await graphBuilder.buildGraph(configUri, position);
        const filteredNodes = graphData.nodes.filter(n => !n.isImport);
        const actual = sortNodes(filteredNodes.map(simplifyNode));

        const expected: SimplifiedNode[] = sortNodes([
            { name: 'API_BASE_URL', kind: vscode.SymbolKind.Variable, isRoot: true, depth: 0, isImport: false, isExpandable: false },
            { name: 'fullUrl', kind: vscode.SymbolKind.Variable, isRoot: false, depth: 1, isImport: false, isExpandable: false },
            { name: 'getApiUrl', kind: vscode.SymbolKind.Function, isRoot: false, depth: 1, isImport: false, isExpandable: false },
            { name: 'baseUrl', kind: vscode.SymbolKind.Property, isRoot: false, depth: 2, isImport: false, isExpandable: false },
            { name: 'url', kind: vscode.SymbolKind.Variable, isRoot: false, depth: 2, isImport: false, isExpandable: false },
            { name: 'get', kind: vscode.SymbolKind.Method, isRoot: false, depth: 3, isImport: false, isExpandable: true },
            { name: 'fetchUsers', kind: vscode.SymbolKind.Function, isRoot: false, depth: 3, isImport: false, isExpandable: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('expandFromNode returns only new nodes', async () => {
        const configUri = vscode.Uri.file(path.join(fixturesPath, 'config.ts'));
        const position = await findSymbolPosition(configUri, 'API_BASE_URL', 5);
        assert.ok(position, 'API_BASE_URL symbol not found');

        const graphData = await graphBuilder.buildGraph(configUri, position);
        const existingNodeIds = new Set(graphData.nodes.map(n => n.id));

        const expandableNode = graphData.nodes.find(n => n.isExpandable);
        if (!expandableNode) {
            return;
        }

        const expandedUri = vscode.Uri.parse(expandableNode.uri);
        const expandedPosition = new vscode.Position(expandableNode.line, expandableNode.character);

        const newGraphBuilder = new GraphBuilder();
        const result = await newGraphBuilder.expandFromNode(
            expandableNode.id,
            expandedUri,
            expandedPosition,
            existingNodeIds
        );

        for (const node of result.nodes) {
            assert.ok(!existingNodeIds.has(node.id), `Node ${node.symbolName} should not already exist`);
        }
    });
});
