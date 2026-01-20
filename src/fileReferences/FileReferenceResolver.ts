import * as vscode from 'vscode';
import { FileReferenceRegistry } from './FileReferenceRegistry';
import type { FileReferenceResult } from './types';

export class FileReferenceResolver {
    private registry = FileReferenceRegistry.getInstance();

    async findFileReferences(
        uri: vscode.Uri,
        token?: vscode.CancellationToken
    ): Promise<FileReferenceResult[]> {
        const document = await vscode.workspace.openTextDocument(uri);
        const provider = await this.registry.getProvider(document);

        if (!provider) {
            return [];
        }

        return provider.findFileReferences(uri, token);
    }
}
