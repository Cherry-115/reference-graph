# Reference Graph - Backlog

## High Priority

### 1. File/Module Node Support
**Problem**: Module-level references (outside any function/class) are skipped.

When `getContainingSymbol()` returns undefined, the reference is ignored. Should create a FileNode instead.

**Example**: 
```typescript
// utils.ts (top-level)
export const config = loadConfig(); // references to loadConfig() don't show utils.ts
```

**Fix**:
- When `getContainingSymbol()` returns undefined → create FileNode
- FileNode uses filename as label, distinct styling
- Recurse: trace who imports/references that file

---

### 2. File Reference Tracing
**Problem**: Cannot trace who imports a file itself.

**Example**:
```vue
<!-- MyComponent.vue -->
<script>
export default { ... }  // cursor here → should find all importers
</script>
```

**Fix**:
- Detect cursor on `export default` or similar file-level export
- Find file's main export symbol
- Trace references to that symbol as starting point

---

## Low Priority

### 3. Dynamic maxDepth Configuration
Config exists in package.json but `GraphBuilder.ts` uses hardcoded `MAX_DEPTH = 3`.

### 4. Refresh Command
Add `referenceGraph.refresh` to re-run graph on current position.
