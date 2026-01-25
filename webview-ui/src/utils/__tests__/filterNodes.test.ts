import { describe, it, expect } from 'vitest';
import { filterNodes } from '../filterNodes';
import { GraphNode } from '../../types/messages';

describe('filterNodes', () => {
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

  it('returns all nodes when patterns are empty', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.ts'),
      createNode('2', 'file:///src/helpers.ts'),
      createNode('3', 'file:///test/utils.test.ts'),
    ];

    const result = filterNodes(nodes, '', '');

    expect(result.matchingIds.size).toBe(3);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(true);
    expect(result.matchingIds.has('3')).toBe(true);
    expect(result.hasError).toBe(false);
  });

  it('filters by include pattern **/*.ts', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.ts'),
      createNode('2', 'file:///src/helpers.js'),
      createNode('3', 'file:///test/utils.test.ts'),
    ];

    const result = filterNodes(nodes, '**/*.ts', '');

    expect(result.matchingIds.size).toBe(2);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('3')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(false);
    expect(result.hasError).toBe(false);
  });

  it('filters by exclude pattern **/node_modules/**', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.ts'),
      createNode('2', 'file:///node_modules/lib/index.ts'),
      createNode('3', 'file:///test/utils.test.ts'),
    ];

    const result = filterNodes(nodes, '', '**/node_modules/**');

    expect(result.matchingIds.size).toBe(2);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('3')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(false);
    expect(result.hasError).toBe(false);
  });

  it('combines include and exclude patterns', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.ts'),
      createNode('2', 'file:///src/node_modules/lib.ts'),
      createNode('3', 'file:///test/utils.test.ts'),
      createNode('4', 'file:///src/helpers.js'),
    ];

    const result = filterNodes(nodes, '**/*.ts', '**/node_modules/**');

    expect(result.matchingIds.size).toBe(2);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('3')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(false);
    expect(result.matchingIds.has('4')).toBe(false);
    expect(result.hasError).toBe(false);
  });

  it('never filters root node', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.js', true),
      createNode('2', 'file:///src/helpers.ts'),
      createNode('3', 'file:///test/utils.test.ts'),
    ];

    const result = filterNodes(nodes, '**/*.ts', '');

    expect(result.matchingIds.size).toBe(3);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(true);
    expect(result.matchingIds.has('3')).toBe(true);
    expect(result.hasError).toBe(false);
  });

  it('returns all nodes on invalid pattern', () => {
    const nodes = [
      createNode('1', 'file:///src/utils.ts'),
      createNode('2', 'file:///src/helpers.ts'),
    ];

    const result = filterNodes(nodes, '[invalid(pattern', '');

    expect(result.matchingIds.size).toBe(2);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(true);
    expect(result.hasError).toBe(true);
  });

  it('extracts pathname from file:// URI', () => {
    const nodes = [
      createNode('1', 'file:///Users/foo/project/src/utils.ts'),
      createNode('2', 'file:///Users/foo/project/test/utils.test.ts'),
    ];

    const result = filterNodes(nodes, 'src/**', '');

    expect(result.matchingIds.size).toBe(1);
    expect(result.matchingIds.has('1')).toBe(true);
    expect(result.matchingIds.has('2')).toBe(false);
    expect(result.hasError).toBe(false);
  });
});
