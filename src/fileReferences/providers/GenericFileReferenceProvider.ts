import * as vscode from 'vscode';
import type { FileReferenceProvider, FileReferenceResult } from '../types';

const EXPORTABLE_SYMBOL_KINDS = new Set([
    vscode.SymbolKind.Class,
    vscode.SymbolKind.Interface,
    vscode.SymbolKind.Function,
    vscode.SymbolKind.Variable,
    vscode.SymbolKind.Constant,
    vscode.SymbolKind.Enum,
    vscode.SymbolKind.Module,
    vscode.SymbolKind.Namespace,
]);

export class GenericFileReferenceProvider implements FileReferenceProvider {
    readonly id = 'generic';
    readonly supportedLanguageIds = ['*'] as const;
    readonly priority = -10;

    async findFileReferences(
        uri: vscode.Uri,
        token?: vscode.CancellationToken
    ): Promise<FileReferenceResult[]> {
        const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
            'vscode.executeDocumentSymbolProvider',
            uri
        );

        if (!symbols || symbols.length === 0) {
            return [];
        }

        const exportableSymbols = this.getExportableSymbols(symbols);
        if (exportableSymbols.length === 0) {
            return [];
        }

        const uriString = uri.toString();
        const seenFiles = new Map<string, FileReferenceResult>();

        for (const symbol of exportableSymbols) {
            if (token?.isCancellationRequested) {
                break;
            }

            const refs = await vscode.commands.executeCommand<vscode.Location[]>(
                'vscode.executeReferenceProvider',
                uri,
                symbol.selectionRange.start
            );

            if (!refs) {
                continue;
            }

            for (const ref of refs) {
                const refUriString = ref.uri.toString();
                if (refUriString === uriString) {
                    continue;
                }

                if (!seenFiles.has(refUriString)) {
                    seenFiles.set(refUriString, {
                        uri: ref.uri,
                        range: ref.range,
                    });
                }
            }
        }

        return Array.from(seenFiles.values());
    }

    private getExportableSymbols(symbols: vscode.DocumentSymbol[]): vscode.DocumentSymbol[] {
        const result: vscode.DocumentSymbol[] = [];

        for (const symbol of symbols) {
            if (EXPORTABLE_SYMBOL_KINDS.has(symbol.kind)) {
                result.push(symbol);
            }
            if (symbol.children.length > 0) {
                result.push(...this.getExportableSymbols(symbol.children));
            }
        }

        return result;
    }
}
