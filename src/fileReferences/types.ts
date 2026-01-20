import * as vscode from 'vscode';

/**
 * Result of a file reference search
 */
export interface FileReferenceResult {
    /** URI of the file containing the import */
    uri: vscode.Uri;
    /** Range of the import statement */
    range: vscode.Range;
    /** Symbol containing the import (if available) */
    containingSymbol?: vscode.DocumentSymbol;
}

/**
 * Provider for finding references to a file.
 *
 * Contributors can implement this interface to add
 * language-specific optimizations for file reference detection.
 *
 * @example
 * ```typescript
 * class MyLanguageProvider implements FileReferenceProvider {
 *     readonly id = 'my-language';
 *     readonly supportedLanguageIds = ['mylang'];
 *     readonly priority = 10;
 *
 *     async findFileReferences(uri: vscode.Uri): Promise<FileReferenceResult[]> {
 *         // Language-specific implementation
 *     }
 * }
 * ```
 */
export interface FileReferenceProvider {
    /**
     * Unique identifier for this provider (for debugging/logging)
     */
    readonly id: string;

    /**
     * Language IDs this provider supports (vscode.TextDocument.languageId).
     * Use '*' to match all languages.
     *
     * @example ['typescript', 'typescriptreact', 'javascript', 'javascriptreact']
     */
    readonly supportedLanguageIds: readonly string[];

    /**
     * Provider priority. Higher values take precedence.
     *
     * Recommended values:
     * - Language-specific optimized provider: 10+
     * - Default: 0
     * - Generic fallback provider: -10
     *
     * @default 0
     */
    readonly priority?: number;

    /**
     * Check if this provider can handle the given document.
     *
     * Use this for checks that can't be done via languageId alone,
     * such as checking if a required extension is active.
     *
     * @returns true if this provider can handle the document
     */
    canHandle?(document: vscode.TextDocument): Promise<boolean>;

    /**
     * Find all files that reference/import the given file.
     *
     * @param uri URI of the file to find references for
     * @param token Cancellation token
     * @returns Array of file reference results
     */
    findFileReferences(
        uri: vscode.Uri,
        token?: vscode.CancellationToken
    ): Promise<FileReferenceResult[]>;
}
