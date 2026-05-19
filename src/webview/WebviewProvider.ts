import * as vscode from 'vscode';
import { GraphBuilder } from '../graph/GraphBuilder';
import { registerBuiltinProviders } from '../fileReferences/providers';
import type { ExtensionMessage, WebviewMessage } from '../graph/types';

export class WebviewProvider {
    private panel: vscode.WebviewPanel | undefined;
    private readonly extensionUri: vscode.Uri;
    private readonly graphBuilder = new GraphBuilder();
    private currentNodeIds = new Set<string>();

    constructor(extensionUri: vscode.Uri) {
        this.extensionUri = extensionUri;
        registerBuiltinProviders();
    }

    async showReferenceGraph(): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor. Place cursor on a symbol first.');
            return;
        }

        const position = editor.selection.active;
        const uri = editor.document.uri;

        if (!this.panel) {
            this.panel = this.createPanel();
        } else {
            this.panel.reveal(vscode.ViewColumn.Beside);
        }

        this.postMessage({ type: 'loading', loading: true });

        try {
            const graphData = await this.graphBuilder.buildGraph(uri, position);

            if (graphData.nodes.length === 0) {
                return this.showFileReferenceGraph(uri);
            }

            this.currentNodeIds = new Set(graphData.nodes.map(n => n.id));
            this.postMessage({ type: 'graphData', data: graphData });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to build reference graph';
            this.postMessage({ type: 'error', message });
        }
    }

    async showFileFunctionsGraph(uri?: vscode.Uri): Promise<void> {
        const targetUri = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!targetUri) {
            vscode.window.showWarningMessage('No file selected.');
            return;
        }

        if (!this.panel) {
            this.panel = this.createPanel();
        } else {
            this.panel.reveal(vscode.ViewColumn.Beside);
        }

        this.currentNodeIds = new Set();
        this.postMessage({ type: 'loading', loading: true });

        try {
            await this.graphBuilder.buildAllFunctionsGraph(targetUri, (update) => {
                for (const node of update.nodes) {
                    this.currentNodeIds.add(node.id);
                }
                this.postMessage({ type: 'graphUpdate', data: update });
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to build file functions graph';
            this.postMessage({ type: 'error', message });
        } finally {
            this.postMessage({ type: 'loading', loading: false });
        }
    }

    async showWorkspaceGraph(): Promise<void> {
        if (!vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0) {
            vscode.window.showWarningMessage('No workspace folder found.');
            return;
        }

        if (!this.panel) {
            this.panel = this.createPanel();
        } else {
            this.panel.reveal(vscode.ViewColumn.Beside);
        }

        this.currentNodeIds = new Set();
        this.postMessage({ type: 'loading', loading: true });

        try {
            await this.graphBuilder.buildWorkspaceGraph((update) => {
                for (const node of update.nodes) {
                    this.currentNodeIds.add(node.id);
                }
                this.postMessage({ type: 'graphUpdate', data: update });
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to build workspace graph';
            this.postMessage({ type: 'error', message });
        } finally {
            this.postMessage({ type: 'loading', loading: false });
        }
    }

    async showFileReferenceGraph(uri?: vscode.Uri): Promise<void> {
        const targetUri = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!targetUri) {
            vscode.window.showWarningMessage('No file selected.');
            return;
        }

        if (!this.panel) {
            this.panel = this.createPanel();
        } else {
            this.panel.reveal(vscode.ViewColumn.Beside);
        }

        this.postMessage({ type: 'loading', loading: true });

        try {
            const graphData = await this.graphBuilder.buildFileReferenceGraph(targetUri);

            if (graphData.nodes.length <= 1) {
                this.postMessage({ type: 'error', message: 'No file references found.' });
                return;
            }

            this.currentNodeIds = new Set(graphData.nodes.map(n => n.id));
            this.postMessage({ type: 'graphData', data: graphData });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to build file reference graph';
            this.postMessage({ type: 'error', message });
        }
    }

    private createPanel(): vscode.WebviewPanel {
        const panel = vscode.window.createWebviewPanel(
            'referenceGraph',
            'Reference Graph',
            vscode.ViewColumn.Beside,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(this.extensionUri, 'out', 'webview-assets'),
                ],
            }
        );

        panel.webview.html = this.getHtmlContent(panel.webview);

        panel.webview.onDidReceiveMessage((message: WebviewMessage) => {
            this.handleMessage(message);
        });

        panel.onDidDispose(() => {
            this.panel = undefined;
        });

        return panel;
    }

    private handleMessage(message: WebviewMessage): void {
        switch (message.type) {
            case 'openFile':
                this.openFile(message.uri, message.line, message.character);
                break;
            case 'expandNode':
                this.handleExpandNode(message.nodeId, message.uri, message.line, message.character);
                break;
            case 'saveImage':
                this.handleSaveImage(message.imageData, message.filename);
                break;
            case 'ready':
                break;
        }
    }

    private async handleExpandNode(nodeId: string, uriString: string, line: number, character: number): Promise<void> {
        try {
            const uri = vscode.Uri.parse(uriString);
            const position = new vscode.Position(line, character);
            const result = await this.graphBuilder.expandFromNode(nodeId, uri, position, this.currentNodeIds);

            for (const node of result.nodes) {
                this.currentNodeIds.add(node.id);
            }

            this.postMessage({ type: 'expandedNodes', data: result });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to expand node';
            this.postMessage({ type: 'error', message });
        }
    }

    private async handleSaveImage(imageData: string, filename: string): Promise<void> {
        try {
            const uri = await vscode.window.showSaveDialog({
                defaultUri: vscode.Uri.file(filename),
                filters: {
                    'PNG Images': ['png']
                }
            });

            if (!uri) {
                // User cancelled - silent return
                return;
            }

            // Convert base64 to buffer
            const base64Data = imageData.replace(/^data:image\/png;base64,/, '');
            const buffer = Buffer.from(base64Data, 'base64');

            // Write file
            await vscode.workspace.fs.writeFile(uri, buffer);

            vscode.window.showInformationMessage(`Graph exported to ${uri.fsPath}`);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to save image';
            vscode.window.showErrorMessage(`Export failed: ${message}`);
        }
    }

    private async openFile(uriString: string, line: number, character: number): Promise<void> {
        try {
            const uri = vscode.Uri.parse(uriString);
            const document = await vscode.workspace.openTextDocument(uri);
            const editor = await vscode.window.showTextDocument(document, {
                viewColumn: vscode.ViewColumn.One,
                preserveFocus: false,
            });

            const position = new vscode.Position(line, character);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(
                new vscode.Range(position, position),
                vscode.TextEditorRevealType.InCenter
            );
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to open file: ${uriString}`);
        }
    }

    private postMessage(message: ExtensionMessage): void {
        this.panel?.webview.postMessage(message);
    }

    private getHtmlContent(webview: vscode.Webview): string {
        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'out', 'webview-assets', 'main.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'out', 'webview-assets', 'style.css')
        );

        const nonce = this.getNonce();

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="
        default-src 'none';
        img-src ${webview.cspSource} https: data:;
        script-src 'nonce-${nonce}' 'wasm-unsafe-eval';
        style-src ${webview.cspSource} 'unsafe-inline';
        font-src ${webview.cspSource};
    ">
    <link href="${styleUri}" rel="stylesheet">
    <title>Reference Graph</title>
</head>
<body>
    <div id="root"></div>
    <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
    }

    private getNonce(): string {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }

    dispose(): void {
        this.panel?.dispose();
    }
}
