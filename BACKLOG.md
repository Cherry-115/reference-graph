# Reference Graph - Backlog

## High Priority

### 1. Expandable Deep Nodes
**Problem**: Nodes beyond depth 3 are not loaded. No way to explore deeper references.

**Expected behavior**:
- Initial load shows up to 3 layers (correct)
- Nodes at max depth show "expand" UI (button, icon, or similar)
- Clicking expand loads 3 more layers from that node
- Repeat as needed for arbitrary depth exploration

---

## Medium Priority

### 2. File Include/Exclude Filters
**Problem**: Large graphs become hard to navigate.

**Solution**: Add filter UI in webview:
- `Files to include` - glob pattern (e.g., `src/**/*.ts`)
- `Files to exclude` - glob pattern (e.g., `**/node_modules/**`)
- Only show nodes matching include AND not matching exclude

---

## Low Priority

### 3. Dynamic maxDepth Configuration
Config exists in package.json but `GraphBuilder.ts` uses hardcoded `MAX_DEPTH = 3`.

### 4. Refresh Command
Add `referenceGraph.refresh` to re-run graph on current position.
