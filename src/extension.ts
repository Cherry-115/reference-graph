import * as vscode from 'vscode';
import { WebviewProvider } from './webview/WebviewProvider';

export function activate(context: vscode.ExtensionContext) {
    const webviewProvider = new WebviewProvider(context.extensionUri);

    const showGraphCmd = vscode.commands.registerCommand(
        'referenceGraph.show',
        (uri?: vscode.Uri) => webviewProvider.showReferenceGraph()
    );

    const showFileFunctionsCmd = vscode.commands.registerCommand(
        'referenceGraph.showFileFunctions',
        (uri?: vscode.Uri) => webviewProvider.showFileFunctionsGraph(uri)
    );

    const showWorkspaceGraphCmd = vscode.commands.registerCommand(
        'referenceGraph.showWorkspaceGraph',
        () => webviewProvider.showWorkspaceGraph()
    );

    context.subscriptions.push(showGraphCmd);
    context.subscriptions.push(showFileFunctionsCmd, showWorkspaceGraphCmd);
    context.subscriptions.push({
        dispose: () => webviewProvider.dispose(),
    });
}

export function deactivate() {}
