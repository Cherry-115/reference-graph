import * as picomatch from 'picomatch';
import { GraphNode } from '../types/messages';

export interface FilterResult {
  matchingIds: Set<string>;
  hasError: boolean;
}

function isValidPattern(pattern: string): boolean {
  let bracketCount = 0;
  let parenCount = 0;

  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    const prevChar = i > 0 ? pattern[i - 1] : '';

    if (prevChar === '\\') {
      continue;
    }

    if (char === '[') {
      bracketCount++;
    }
    if (char === ']') {
      bracketCount--;
    }
    if (char === '(') {
      parenCount++;
    }
    if (char === ')') {
      parenCount--;
    }

    if (bracketCount < 0 || parenCount < 0) {
      return false;
    }
  }

  return bracketCount === 0 && parenCount === 0;
}

/**
 * Filters graph nodes based on include and exclude glob patterns.
 * Root nodes are never filtered out.
 *
 * @param nodes - Array of GraphNode objects to filter
 * @param includePattern - Glob pattern for files to include (empty = include all)
 * @param excludePattern - Glob pattern for files to exclude (empty = exclude none)
 * @returns Object with matchingIds Set and hasError flag
 */
export function filterNodes(
  nodes: GraphNode[],
  includePattern: string,
  excludePattern: string
): FilterResult {
  const matchingIds = new Set<string>();
  let hasError = false;

  // If both patterns are empty, include all nodes
  if (!includePattern && !excludePattern) {
    nodes.forEach((node) => matchingIds.add(node.id));
    return { matchingIds, hasError };
  }

  const micromatchOptions = { dot: true, noextglob: true };

  // Validate patterns for syntax errors
  if (includePattern && !isValidPattern(includePattern)) {
    hasError = true;
    nodes.forEach((node) => matchingIds.add(node.id));
    return { matchingIds, hasError };
  }

  if (excludePattern && !isValidPattern(excludePattern)) {
    hasError = true;
    nodes.forEach((node) => matchingIds.add(node.id));
    return { matchingIds, hasError };
  }

  try {
    for (const node of nodes) {
      // Root nodes are always included
      if (node.isRoot) {
        matchingIds.add(node.id);
        continue;
      }

      // Extract and decode pathname from file:// URI (URIs are %-encoded, patterns are not)
      let pathname: string;
      try {
        pathname = decodeURIComponent(new URL(node.uri).pathname);
      } catch {
        // If URI parsing fails, skip this node
        continue;
      }

       // Check include pattern (if provided, node must match)
       if (includePattern) {
         const includeMatch =
           picomatch.isMatch(pathname, includePattern, micromatchOptions) ||
           picomatch.isMatch(pathname, `**/${includePattern}`, micromatchOptions);
         if (!includeMatch) {
           continue;
         }
       }

       // Check exclude pattern (if provided, node must not match)
       if (excludePattern) {
         const excludeMatch =
           picomatch.isMatch(pathname, excludePattern, micromatchOptions) ||
           picomatch.isMatch(pathname, `**/${excludePattern}`, micromatchOptions);
         if (excludeMatch) {
           continue;
         }
       }

      // Node passed all filters
      matchingIds.add(node.id);
    }
  } catch (error) {
    // On any error, return all nodes and set hasError flag
    hasError = true;
    nodes.forEach((node) => matchingIds.add(node.id));
  }

  return { matchingIds, hasError };
}
