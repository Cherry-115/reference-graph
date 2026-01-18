import * as vscode from 'vscode';

const LINES_BEFORE = 3;
const LINES_AFTER = 3;

export async function getCodeSnippet(
    uri: vscode.Uri,
    line: number
): Promise<string> {
    try {
        const document = await vscode.workspace.openTextDocument(uri);
        const startLine = Math.max(0, line - LINES_BEFORE);
        const endLine = Math.min(document.lineCount - 1, line + LINES_AFTER);

        const lines: string[] = [];
        for (let i = startLine; i <= endLine; i++) {
            lines.push(document.lineAt(i).text);
        }

        return lines.join('\n');
    } catch {
        return '';
    }
}

export function getLanguageFromUri(uri: vscode.Uri): string {
    const ext = uri.fsPath.split('.').pop()?.toLowerCase() || '';

    const extMap: Record<string, string> = {
        ts: 'typescript',
        tsx: 'tsx',
        js: 'javascript',
        jsx: 'jsx',
        py: 'python',
        go: 'go',
        rs: 'rust',
        java: 'java',
        c: 'c',
        cpp: 'cpp',
        cc: 'cpp',
        cxx: 'cpp',
        h: 'c',
        hpp: 'cpp',
        cs: 'csharp',
        rb: 'ruby',
        php: 'php',
        swift: 'swift',
        kt: 'kotlin',
        vue: 'vue',
        html: 'html',
        css: 'css',
        json: 'json',
        yml: 'yaml',
        yaml: 'yaml',
        md: 'markdown',
    };

    return extMap[ext] || 'typescript';
}
