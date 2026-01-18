import { createHighlighter, type Highlighter, type BundledLanguage } from 'shiki';
import type { HighlightRange } from '../types/messages';

interface ShikiDecoration {
  start: { line: number; character: number };
  end: { line: number; character: number };
  properties: { class: string };
}

let highlighterPromise: Promise<Highlighter> | null = null;

const SUPPORTED_LANGUAGES: BundledLanguage[] = [
  'typescript',
  'javascript',
  'tsx',
  'jsx',
  'python',
  'go',
  'rust',
  'java',
  'c',
  'cpp',
  'csharp',
  'ruby',
  'php',
  'swift',
  'kotlin',
  'vue',
  'html',
  'css',
  'json',
  'yaml',
  'markdown',
];

export async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ['dark-plus'],
      langs: SUPPORTED_LANGUAGES,
    });
  }
  return highlighterPromise;
}

export function getLanguageFromPath(filePath: string): BundledLanguage {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  
  const extMap: Record<string, BundledLanguage> = {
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

export async function highlightCode(
  code: string,
  language: BundledLanguage,
  highlightRange?: HighlightRange
): Promise<string> {
  const highlighter = await getHighlighter();
  
  const safeLanguage = SUPPORTED_LANGUAGES.includes(language) ? language : 'typescript';
  
  const decorations: ShikiDecoration[] = [];
  if (highlightRange) {
    decorations.push({
      start: { line: highlightRange.line, character: highlightRange.startChar },
      end: { line: highlightRange.line, character: highlightRange.endChar },
      properties: { class: 'highlighted-symbol' },
    });
  }
  
  return highlighter.codeToHtml(code, {
    lang: safeLanguage,
    theme: 'dark-plus',
    decorations,
  });
}
