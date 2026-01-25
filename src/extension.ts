import * as vscode from 'vscode';
import { WebviewProvider } from './webview/WebviewProvider';

export function activate(context: vscode.ExtensionContext) {
    const webviewProvider = new WebviewProvider(context.extensionUri);

    const showGraphCmd = vscode.commands.registerCommand(
        'referenceGraph.show',
        (uri?: vscode.Uri) => webviewProvider.showReferenceGraph(uri)
    );

    context.subscriptions.push(showGraphCmd);
    context.subscriptions.push({
        dispose: () => webviewProvider.dispose(),
    });
}

export function deactivate() {}
