import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import { GraphBuilder } from '../graph/GraphBuilder';
import { FileReferenceResolver } from '../fileReferences/FileReferenceResolver';
import { registerBuiltinProviders } from '../fileReferences/providers';
import type { GraphNode } from '../graph/types';

const fixturesPath = path.join(__dirname, '..', '..', 'src', 'test', 'fixtures', 'file-references');
const vueFixturesPath = path.join(__dirname, '..', '..', 'src', 'test', 'fixtures', 'vue-file-references');
const vueComponentFixturesPath = path.join(__dirname, '..', '..', 'src', 'test', 'fixtures', 'vue-component-references');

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

interface VolarLabsExports {
    volarLabs?: {
        languageClients: unknown[];
        onDidAddLanguageClient?: vscode.Event<unknown>;
    };
}

async function waitForLanguageServerReady(
    doc: vscode.TextDocument,
    maxAttempts = 20,
    delayMs = 500
): Promise<void> {
    for (let i = 0; i < maxAttempts; i++) {
        try {
            const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
                'vscode.executeDocumentSymbolProvider',
                doc.uri
            );
            if (symbols !== undefined && symbols !== null) {
                return;
            }
        } catch {
        }
        await new Promise(r => setTimeout(r, delayMs));
    }
    throw new Error('Language server did not become ready');
}

async function waitForVolar(): Promise<void> {
    const volarExtension = vscode.extensions.getExtension('Vue.volar');
    if (!volarExtension) {
        throw new Error('Vue.volar extension is not installed. Install it or run: npm test with installExtensions configured.');
    }

    // Activate extension (creates empty languageClients[])
    if (!volarExtension.isActive) {
        await volarExtension.activate();
    }

    // CRITICAL: Open AND SHOW a .vue file to trigger language server initialization
    // Volar only starts the language server when a .vue file is VISIBLE in the editor
    const vueFixture = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));
    const doc = await vscode.workspace.openTextDocument(vueFixture);
    await vscode.window.showTextDocument(doc);

    const exports = volarExtension.exports as VolarLabsExports | undefined;

    // If client already available, wait for server readiness and return
    if (exports?.volarLabs?.languageClients?.length) {
        await waitForLanguageServerReady(doc);
        return;
    }

    // Wait for language client via onDidAddLanguageClient event
    if (exports?.volarLabs?.onDidAddLanguageClient) {
        await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Timeout waiting for Volar language client (15s)'));
            }, 15000);

            const disposable = exports.volarLabs!.onDidAddLanguageClient!(() => {
                clearTimeout(timeout);
                disposable.dispose();
                resolve();
            });
        });
        await waitForLanguageServerReady(doc);
        return;
    }

    // Fallback: poll for language client (shouldn't be needed)
    for (let i = 0; i < 30; i++) {
        const currentExports = volarExtension.exports as VolarLabsExports | undefined;
        if (currentExports?.volarLabs?.languageClients?.length) {
            await waitForLanguageServerReady(doc);
            return;
        }
        await new Promise(r => setTimeout(r, 500));
    }

    throw new Error('Vue.volar extension activated but no language client available after 15s.');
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

suite('Vue FileReferenceResolver Test Suite', function () {
    this.timeout(30000);

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForVolar();

        const coreUri = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));
        const consumerUri = vscode.Uri.file(path.join(vueFixturesPath, 'consumer.vue'));
        const anotherUri = vscode.Uri.file(path.join(vueFixturesPath, 'anotherConsumer.vue'));
        await vscode.workspace.openTextDocument(coreUri);
        await vscode.workspace.openTextDocument(consumerUri);
        await vscode.workspace.openTextDocument(anotherUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    test('finds files that import core.vue', async () => {
        const resolver = new FileReferenceResolver();
        const coreUri = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));

        const references = await resolver.findFileReferences(coreUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['anotherConsumer.vue', 'consumer.vue']);
    });

    test('finds files that import consumer.vue', async () => {
        const resolver = new FileReferenceResolver();
        const consumerUri = vscode.Uri.file(path.join(vueFixturesPath, 'consumer.vue'));

        const references = await resolver.findFileReferences(consumerUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['anotherConsumer.vue']);
    });

    test('anotherConsumer.vue has no incoming references', async () => {
        const resolver = new FileReferenceResolver();
        const anotherUri = vscode.Uri.file(path.join(vueFixturesPath, 'anotherConsumer.vue'));

        const references = await resolver.findFileReferences(anotherUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, []);
    });
});

suite('Vue GraphBuilder File Reference Test Suite', function () {
    this.timeout(30000);

    let graphBuilder: GraphBuilder;

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForVolar();

        const coreUri = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));
        const consumerUri = vscode.Uri.file(path.join(vueFixturesPath, 'consumer.vue'));
        const anotherUri = vscode.Uri.file(path.join(vueFixturesPath, 'anotherConsumer.vue'));
        await vscode.workspace.openTextDocument(coreUri);
        await vscode.workspace.openTextDocument(consumerUri);
        await vscode.workspace.openTextDocument(anotherUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    setup(() => {
        graphBuilder = new GraphBuilder();
    });

    test('graph structure for core.vue (recursive)', async () => {
        const coreUri = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));

        const graphData = await graphBuilder.buildFileReferenceGraph(coreUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'core.vue', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
            { name: 'consumer.vue', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
            { name: 'anotherConsumer.vue', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
            { name: 'anotherConsumer.vue', kind: vscode.SymbolKind.File, isRoot: false, depth: 2, isImport: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('graph structure for consumer.vue (recursive)', async () => {
        const consumerUri = vscode.Uri.file(path.join(vueFixturesPath, 'consumer.vue'));

        const graphData = await graphBuilder.buildFileReferenceGraph(consumerUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'consumer.vue', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
            { name: 'anotherConsumer.vue', kind: vscode.SymbolKind.File, isRoot: false, depth: 1, isImport: true },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('graph structure for anotherConsumer.vue (leaf file)', async () => {
        const anotherUri = vscode.Uri.file(path.join(vueFixturesPath, 'anotherConsumer.vue'));

        const graphData = await graphBuilder.buildFileReferenceGraph(anotherUri);
        const actual = sortNodes(graphData.nodes.map(simplifyNode));

        const expected: SimplifiedFileNode[] = sortNodes([
            { name: 'anotherConsumer.vue', kind: vscode.SymbolKind.File, isRoot: true, depth: 0, isImport: false },
        ]);

        assert.deepStrictEqual(actual, expected);
    });

    test('edge structure for core.vue', async () => {
        const coreUri = vscode.Uri.file(path.join(vueFixturesPath, 'core.vue'));

        const graphData = await graphBuilder.buildFileReferenceGraph(coreUri);

        assert.strictEqual(graphData.edges.length, 3, 'Expected 3 edges');

        const rootId = graphData.rootId;
        const edgesToRoot = graphData.edges.filter(e => e.target === rootId);
        assert.strictEqual(edgesToRoot.length, 2, 'Expected 2 edges pointing to root (core.vue)');
    });
});

suite('Vue Component Reference Test Suite (export default defineComponent pattern)', function () {
    this.timeout(30000);

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForVolar();

        const toggleButtonUri = vscode.Uri.file(path.join(vueComponentFixturesPath, 'ToggleButton.vue'));
        const listContainerUri = vscode.Uri.file(path.join(vueComponentFixturesPath, 'ListContainer.vue'));
        const pageViewUri = vscode.Uri.file(path.join(vueComponentFixturesPath, 'PageView.vue'));
        await vscode.workspace.openTextDocument(toggleButtonUri);
        await vscode.workspace.openTextDocument(listContainerUri);
        await vscode.workspace.openTextDocument(pageViewUri);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    test('finds files that import ToggleButton.vue (export default defineComponent pattern)', async () => {
        const resolver = new FileReferenceResolver();
        const toggleButtonUri = vscode.Uri.file(path.join(vueComponentFixturesPath, 'ToggleButton.vue'));

        const references = await resolver.findFileReferences(toggleButtonUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['ListContainer.vue', 'PageView.vue']);
    });

    test('ListContainer.vue has no incoming references', async () => {
        const resolver = new FileReferenceResolver();
        const listContainerUri = vscode.Uri.file(path.join(vueComponentFixturesPath, 'ListContainer.vue'));

        const references = await resolver.findFileReferences(listContainerUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, []);
    });
});
