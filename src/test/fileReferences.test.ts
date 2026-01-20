import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import { GraphBuilder } from '../graph/GraphBuilder';
import { FileReferenceResolver } from '../fileReferences/FileReferenceResolver';
import { registerBuiltinProviders } from '../fileReferences/providers';
import type { GraphNode } from '../graph/types';

const fixturesPath = path.join(__dirname, '..', '..', 'src', 'test', 'fixtures', 'file-references');

interface SimplifiedFileNode {
    name: string;
    kind: number;
    isRoot: boolean;
    depth: number;
    isImport: boolean;
}

function simplifyNode(node: GraphNode): SimplifiedFileNode {
    return {
        name: node.symbolName,
        kind: node.symbolKind,
        isRoot: node.isRoot,
        depth: node.depth,
        isImport: node.isImport,
    };
}

function sortNodes(nodes: SimplifiedFileNode[]): SimplifiedFileNode[] {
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

suite('FileReferenceResolver Test Suite', function () {
    this.timeout(30000);

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForTypeScript();

        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.ts'));
        const consumerUri = vscode.Uri.file(path.join(fixturesPath, 'consumer.ts'));
        const anotherUri = vscode.Uri.file(path.join(fixturesPath, 'anotherConsumer.ts'));
        await vscode.workspace.openTextDocument(coreUri);
        await vscode.workspace.openTextDocument(consumerUri);
        await vscode.workspace.openTextDocument(anotherUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    test('finds files that import core.ts', async () => {
        const resolver = new FileReferenceResolver();
        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.ts'));

        const references = await resolver.findFileReferences(coreUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['anotherConsumer.ts', 'consumer.ts']);
    });

    test('finds files that import consumer.ts', async () => {
        const resolver = new FileReferenceResolver();
        const consumerUri = vscode.Uri.file(path.join(fixturesPath, 'consumer.ts'));

        const references = await resolver.findFileReferences(consumerUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['anotherConsumer.ts']);
    });

    test('anotherConsumer.ts has no incoming references', async () => {
        const resolver = new FileReferenceResolver();
        const anotherUri = vscode.Uri.file(path.join(fixturesPath, 'anotherConsumer.ts'));

        const references = await resolver.findFileReferences(anotherUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, []);
    });
});

suite('GraphBuilder File Reference Test Suite', function () {
    this.timeout(30000);

    let graphBuilder: GraphBuilder;

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForTypeScript();

        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.ts'));
        const consumerUri = vscode.Uri.file(path.join(fixturesPath, 'consumer.ts'));
        const anotherUri = vscode.Uri.file(path.join(fixturesPath, 'anotherConsumer.ts'));
        await vscode.workspace.openTextDocument(coreUri);
        await vscode.workspace.openTextDocument(consumerUri);
        await vscode.workspace.openTextDocument(anotherUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    setup(() => {
        graphBuilder = new GraphBuilder();
    });

    test('graph structure for core.ts (recursive)', async () => {
        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.ts'));

        const graphData = await graphBuilder.buildFileReferenceGraph(coreUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'core.ts', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
            { name: 'consumer.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
            { name: 'anotherConsumer.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
            { name: 'anotherConsumer.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 2, isImport: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('graph structure for consumer.ts (recursive)', async () => {
        const consumerUri = vscode.Uri.file(path.join(fixturesPath, 'consumer.ts'));

        const graphData = await graphBuilder.buildFileReferenceGraph(consumerUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'consumer.ts', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
            { name: 'anotherConsumer.ts', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('graph structure for anotherConsumer.ts (leaf file)', async () => {
        const anotherUri = vscode.Uri.file(path.join(fixturesPath, 'anotherConsumer.ts'));

        const graphData = await graphBuilder.buildFileReferenceGraph(anotherUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'anotherConsumer.ts', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('edge structure for core.ts', async () => {
        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.ts'));

        const graphData = await graphBuilder.buildFileReferenceGraph(coreUri);

        assert.strictEqual(graphData.edges.length, 3, 'Expected 3 edges');

        const rootId = graphData.rootId;
        const edgesToRoot = graphData.edges.filter(e => e.target === rootId);
        assert.strictEqual(edgesToRoot.length, 2, 'Expected 2 edges pointing to root (core.ts)');
    });
});
