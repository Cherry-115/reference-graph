# Reference Graph - Backlog

## High Priority

### 1. File Reference Tracing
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

### 2. Dynamic maxDepth Configuration
Config exists in package.json but `GraphBuilder.ts` uses hardcoded `MAX_DEPTH = 3`.

### 3. Refresh Command
Add `referenceGraph.refresh` to re-run graph on current position.
