import * as vscode from 'vscode';
import type { FileReferenceProvider, FileReferenceResult } from '../types';

const VOLAR_EXTENSION_ID = 'Vue.volar';

export class VueFileReferenceProvider implements FileReferenceProvider {
    readonly id = 'vue';
    readonly supportedLanguageIds = ['vue'] as const;
    readonly priority = 10;

    async canHandle(_document: vscode.TextDocument): Promise<boolean> {
        const vueExtension = vscode.extensions.getExtension(VOLAR_EXTENSION_ID);
        return vueExtension?.isActive ?? false;
    }

    async findFileReferences(
        uri: vscode.Uri,
        token?: vscode.CancellationToken
    ): Promise<FileReferenceResult[]> {
        const document = await vscode.workspace.openTextDocument(uri);
        const text = document.getText();

        const uriString = uri.toString();
        const seenFiles = new Map<string, FileReferenceResult>();

        const positions = this.findExportPositions(text, document);

        for (const position of positions) {
            if (token?.isCancellationRequested) {
                break;
            }

            const refs = await vscode.commands.executeCommand<vscode.Location[]>(
                'vscode.executeReferenceProvider',
                uri,
                position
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

    private findExportPositions(text: string, document: vscode.TextDocument): vscode.Position[] {
        const positions: vscode.Position[] = [];

        const exportDefaultMatch = text.match(/export\s+(default)\b/);
        if (exportDefaultMatch && exportDefaultMatch.index !== undefined) {
            const defaultKeywordStart = exportDefaultMatch.index + exportDefaultMatch[0].indexOf('default');
            positions.push(document.positionAt(defaultKeywordStart));
        }

        const namedExportRegex = /export\s+(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/g;
        let match;
        while ((match = namedExportRegex.exec(text)) !== null) {
            const identifierName = match[1];
            const identifierStart = match.index + match[0].lastIndexOf(identifierName);
            positions.push(document.positionAt(identifierStart));
        }

        return positions;
    }
}
