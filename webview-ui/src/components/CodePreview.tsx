import { useEffect, useState, memo } from 'react';
import { highlightCode } from '../lib/highlighter';
import type { BundledLanguage } from 'shiki';
import type { HighlightRange } from '../types/messages';

interface CodePreviewProps {
  code: string;
  language: string;
  startLine: number;
  highlightLineIndex: number;
  highlightRange?: HighlightRange;
}

export const CodePreview = memo(function CodePreview({
  code,
  language,
  startLine,
  highlightLineIndex,
  highlightRange,
}: CodePreviewProps) {
  const [highlightedHtml, setHighlightedHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function highlight() {
      try {
        const lang = (language || 'typescript') as BundledLanguage;
        const html = await highlightCode(code, lang, highlightRange);
        if (!cancelled) {
          setHighlightedHtml(html);
        }
      } catch (err) {
        console.error('Highlighting failed:', err);
        if (!cancelled) {
          setHighlightedHtml(null);
        }
      }
    }

    highlight();

    return () => {
      cancelled = true;
    };
  }, [code, language, highlightRange]);

  const lines = code.split('\n');

  if (highlightedHtml) {
    return (
      <div className="code-preview">
        <div dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
      </div>
    );
  }

  return (
    <div className="code-preview">
      <pre>
        <code>
          {lines.map((line, index) => (
            <div
              key={index}
              className={`code-line ${index === highlightLineIndex ? 'highlighted' : ''}`}
            >
              <span className="code-line-number">{startLine + index}</span>
              <span className="code-line-content">{line || ' '}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
});
