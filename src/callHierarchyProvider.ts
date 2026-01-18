import * as vscode from 'vscode';

export interface CallHierarchyResult {
    items: vscode.CallHierarchyItem[];
    available: boolean;
}

export async function tryPrepareCallHierarchy(
    uri: vscode.Uri,
    position: vscode.Position
): Promise<CallHierarchyResult> {
    try {
        const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
            'vscode.prepareCallHierarchy',
            uri,
            position
        );
        
        if (items && items.length > 0) {
            return { items, available: true };
        }
        return { items: [], available: false };
    } catch {
        return { items: [], available: false };
    }
}

export async function getIncomingCalls(
    item: vscode.CallHierarchyItem
): Promise<vscode.CallHierarchyIncomingCall[]> {
    try {
        const calls = await vscode.commands.executeCommand<vscode.CallHierarchyIncomingCall[]>(
            'vscode.provideIncomingCalls',
            item
        );
        return calls || [];
    } catch {
        return [];
    }
}
