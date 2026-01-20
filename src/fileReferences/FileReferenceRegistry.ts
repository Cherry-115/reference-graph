import * as vscode from 'vscode';
import type { FileReferenceProvider } from './types';

export class FileReferenceRegistry {
    private static instance: FileReferenceRegistry;
    private providers: Map<string, FileReferenceProvider[]> = new Map();
    private globalProviders: FileReferenceProvider[] = [];

    private constructor() {}

    static getInstance(): FileReferenceRegistry {
        if (!FileReferenceRegistry.instance) {
            FileReferenceRegistry.instance = new FileReferenceRegistry();
        }
        return FileReferenceRegistry.instance;
    }

    register(provider: FileReferenceProvider): vscode.Disposable {
        for (const langId of provider.supportedLanguageIds) {
            if (langId === '*') {
                this.globalProviders.push(provider);
                this.sortByPriority(this.globalProviders);
            } else {
                const existing = this.providers.get(langId) || [];
                existing.push(provider);
                this.providers.set(langId, existing);
                this.sortByPriority(this.providers.get(langId)!);
            }
        }

        return new vscode.Disposable(() => this.unregister(provider));
    }

    async getProvider(
        document: vscode.TextDocument
    ): Promise<FileReferenceProvider | undefined> {
        const langId = document.languageId;

        const langProviders = this.providers.get(langId) || [];
        const allProviders = [...langProviders, ...this.globalProviders];
        this.sortByPriority(allProviders);

        for (const provider of allProviders) {
            if (provider.canHandle) {
                if (await provider.canHandle(document)) {
                    return provider;
                }
            } else {
                return provider;
            }
        }

        return undefined;
    }

    getRegisteredProviderIds(): string[] {
        const ids = new Set<string>();
        for (const providers of this.providers.values()) {
            for (const p of providers) {
                ids.add(p.id);
            }
        }
        for (const p of this.globalProviders) {
            ids.add(p.id);
        }
        return Array.from(ids);
    }

    private unregister(provider: FileReferenceProvider): void {
        for (const langId of provider.supportedLanguageIds) {
            if (langId === '*') {
                this.globalProviders = this.globalProviders.filter(p => p !== provider);
            } else {
                const existing = this.providers.get(langId);
                if (existing) {
                    this.providers.set(langId, existing.filter(p => p !== provider));
                }
            }
        }
    }

    private sortByPriority(providers: FileReferenceProvider[]): void {
        providers.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    }
}
