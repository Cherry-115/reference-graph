import * as vscode from 'vscode';
import type { FileReferenceProvider, FileReferenceResult } from '../types';

const TYPESCRIPT_LANGUAGE_IDS = [
    'typescript',
    'typescriptreact',
    'javascript',
    'javascriptreact',
] as const;

export class TypeScriptFileReferenceProvider implements FileReferenceProvider {
    readonly id = 'typescript';
    readonly supportedLanguageIds = TYPESCRIPT_LANGUAGE_IDS;
    readonly priority = 10;

    async canHandle(document: vscode.TextDocument): Promise<boolean> {
        const tsExtension = vscode.extensions.getExtension(
            'vscode.typescript-language-features'
        );
        return tsExtension?.isActive ?? false;
    }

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

        const exportedSymbols = this.findExportedSymbols(symbols);
        if (exportedSymbols.length === 0) {
            return [];
        }

        const uriString = uri.toString();
        const seenFiles = new Map<string, FileReferenceResult>();

        for (const symbol of exportedSymbols) {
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

    private findExportedSymbols(symbols: vscode.DocumentSymbol[]): vscode.DocumentSymbol[] {
        const exported: vscode.DocumentSymbol[] = [];

        for (const symbol of symbols) {
            if (this.isExportableKind(symbol.kind)) {
                exported.push(symbol);
            }
            if (symbol.children.length > 0) {
                exported.push(...this.findExportedSymbols(symbol.children));
            }
        }

        return exported;
    }

    private isExportableKind(kind: vscode.SymbolKind): boolean {
        return [
            vscode.SymbolKind.Function,
            vscode.SymbolKind.Class,
            vscode.SymbolKind.Interface,
            vscode.SymbolKind.Variable,
            vscode.SymbolKind.Constant,
            vscode.SymbolKind.Enum,
            vscode.SymbolKind.TypeParameter,
        ].includes(kind);
    }
}
