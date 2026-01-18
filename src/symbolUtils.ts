import * as vscode from 'vscode';

const FUNCTION_LIKE_KINDS = new Set([
    vscode.SymbolKind.Function,
    vscode.SymbolKind.Method,
    vscode.SymbolKind.Constructor,
]);

export interface SymbolInfo {
    symbol: vscode.DocumentSymbol;
    isFunctionLike: boolean;
}

export async function getSymbolAtPosition(
    uri: vscode.Uri,
    position: vscode.Position
): Promise<SymbolInfo | undefined> {
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
        'vscode.executeDocumentSymbolProvider',
        uri
    );

    if (!symbols || symbols.length === 0) {
        return undefined;
    }

    const symbol = findDeepestSymbolBySelectionRange(symbols, position);
    if (!symbol) {
        return undefined;
    }

    return {
        symbol,
        isFunctionLike: FUNCTION_LIKE_KINDS.has(symbol.kind),
    };
}

function findDeepestSymbolBySelectionRange(
    symbols: vscode.DocumentSymbol[],
    position: vscode.Position
): vscode.DocumentSymbol | undefined {
    for (const symbol of symbols) {
        if (symbol.selectionRange.contains(position)) {
            const childMatch = findDeepestSymbolBySelectionRange(symbol.children, position);
            return childMatch || symbol;
        }
        
        if (symbol.range.contains(position) && symbol.children.length > 0) {
            const childMatch = findDeepestSymbolBySelectionRange(symbol.children, position);
            if (childMatch) {
                return childMatch;
            }
        }
    }
    return undefined;
}

export function getSymbolKindName(kind: vscode.SymbolKind): string {
    const names: Record<number, string> = {
        [vscode.SymbolKind.File]: 'File',
        [vscode.SymbolKind.Module]: 'Module',
        [vscode.SymbolKind.Namespace]: 'Namespace',
        [vscode.SymbolKind.Package]: 'Package',
        [vscode.SymbolKind.Class]: 'Class',
        [vscode.SymbolKind.Method]: 'Method',
        [vscode.SymbolKind.Property]: 'Property',
        [vscode.SymbolKind.Field]: 'Field',
        [vscode.SymbolKind.Constructor]: 'Constructor',
        [vscode.SymbolKind.Enum]: 'Enum',
        [vscode.SymbolKind.Interface]: 'Interface',
        [vscode.SymbolKind.Function]: 'Function',
        [vscode.SymbolKind.Variable]: 'Variable',
        [vscode.SymbolKind.Constant]: 'Constant',
        [vscode.SymbolKind.String]: 'String',
        [vscode.SymbolKind.Number]: 'Number',
        [vscode.SymbolKind.Boolean]: 'Boolean',
        [vscode.SymbolKind.Array]: 'Array',
        [vscode.SymbolKind.Object]: 'Object',
        [vscode.SymbolKind.Key]: 'Key',
        [vscode.SymbolKind.Null]: 'Null',
        [vscode.SymbolKind.EnumMember]: 'EnumMember',
        [vscode.SymbolKind.Struct]: 'Struct',
        [vscode.SymbolKind.Event]: 'Event',
        [vscode.SymbolKind.Operator]: 'Operator',
        [vscode.SymbolKind.TypeParameter]: 'TypeParameter',
    };
    return names[kind] || 'Unknown';
}
