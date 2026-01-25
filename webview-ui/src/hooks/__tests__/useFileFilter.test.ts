import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useFileFilter } from '../useFileFilter';
import { GraphNode } from '../../types/messages';

describe('useFileFilter', () => {
  const createNode = (
    id: string,
    uri: string,
    isRoot: boolean = false
  ): GraphNode => ({
    id,
    uri,
    isRoot,
    symbolName: 'test',
    symbolKind: 12,
    line: 0,
    character: 0,
    codeSnippet: 'test code',
    language: 'typescript',
    depth: 0,
    isImport: false,
    isExpandable: false,
  });

  const testNodes: GraphNode[] = [
    createNode('1', 'file:///src/utils.ts'),
    createNode('2', 'file:///src/helpers.ts'),
    createNode('3', 'file:///test/utils.test.ts'),
    createNode('root', 'file:///root', true),
  ];

  it('returns all node IDs when patterns are empty', () => {
    const { result } = renderHook(() => useFileFilter(testNodes));

    expect(result.current.includePattern).toBe('');
    expect(result.current.excludePattern).toBe('');
    expect(result.current.filterMode).toBe('dim');
    expect(result.current.matchingIds.size).toBe(4);
    expect(result.current.hasError).toBe(false);
    expect(result.current.matchingIds.has('1')).toBe(true);
    expect(result.current.matchingIds.has('2')).toBe(true);
    expect(result.current.matchingIds.has('3')).toBe(true);
    expect(result.current.matchingIds.has('root')).toBe(true);
  });

  it('updates matchingIds when includePattern changes', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFileFilter(testNodes));

    act(() => {
      result.current.setIncludePattern('**/*.test.ts');
    });

    expect(result.current.includePattern).toBe('**/*.test.ts');

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current.matchingIds.size).toBe(2);
    expect(result.current.matchingIds.has('3')).toBe(true);
    expect(result.current.matchingIds.has('root')).toBe(true);
    expect(result.current.matchingIds.has('1')).toBe(false);

    vi.useRealTimers();
  });

  it('debounces pattern changes', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFileFilter(testNodes));

    // Rapid pattern updates
    act(() => {
      result.current.setIncludePattern('**/*.ts');
    });

    act(() => {
      result.current.setIncludePattern('**/*.test.ts');
    });

    act(() => {
      result.current.setIncludePattern('**/*.test.ts');
    });

    // Immediately after updates, matchingIds should still reflect old state
    // (debounce hasn't fired yet)
    expect(result.current.matchingIds.size).toBe(4);

    // Fast-forward time by 300ms
    act(() => {
      vi.advanceTimersByTime(300);
    });

    // Now debounce should have fired and matchingIds updated
    expect(result.current.matchingIds.size).toBe(2);
    expect(result.current.matchingIds.has('3')).toBe(true);
    expect(result.current.matchingIds.has('root')).toBe(true);

    vi.useRealTimers();
  });

  it('toggles filterMode between dim and hide', () => {
    const { result } = renderHook(() => useFileFilter(testNodes));

    expect(result.current.filterMode).toBe('dim');

    act(() => {
      result.current.setFilterMode('hide');
    });

    expect(result.current.filterMode).toBe('hide');

    act(() => {
      result.current.setFilterMode('dim');
    });

    expect(result.current.filterMode).toBe('dim');
  });
});
