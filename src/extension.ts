import * as vscode from 'vscode';
import { WebviewProvider } from './webview/WebviewProvider';

export function activate(context: vscode.ExtensionContext) {
    const webviewProvider = new WebviewProvider(context.extensionUri);

    const showGraphCmd = vscode.commands.registerCommand(
        'referenceGraph.show',
        () => webviewProvider.showReferenceGraph()
    );

    const showFileRefsCmd = vscode.commands.registerCommand(
        'referenceGraph.showFileReferences',
        (uri?: vscode.Uri) => webviewProvider.showFileReferenceGraph(uri)
    );

    context.subscriptions.push(showGraphCmd, showFileRefsCmd);
    context.subscriptions.push({
        dispose: () => webviewProvider.dispose(),
    });
}

export function deactivate() {}
