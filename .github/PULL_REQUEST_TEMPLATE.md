## Screenshot

<!-- REQUIRED: Attach a screenshot or GIF showing the change -->

## Summary

<!-- Brief description of what this PR does -->

## Manual QA Checklist

<!-- Check all items you've verified. Leave unchecked items with a note if not applicable. -->

### Graph Rendering
- [ ] Nodes don't overlap each other
- [ ] Edges route cleanly (no edge-node overlaps)
- [ ] Root node has distinct styling
- [ ] Layout fits well for your test case

### Navigation
- [ ] Click node → correct file opens at correct line
- [ ] Editor gains focus after click (not stuck in webview)

### Node Expansion
- [ ] "expand" label appears on expandable nodes
- [ ] Clicking expand adds new nodes to graph
- [ ] Graph re-layouts smoothly after expansion

### Search (Cmd/Ctrl+F)
- [ ] Search bar opens
- [ ] Matching nodes highlight
- [ ] Enter cycles to next match
- [ ] Shift+Enter cycles to previous match
- [ ] View auto-centers on focused match
- [ ] Escape closes search

### File Filter
- [ ] Include pattern filters correctly (e.g., `src/**/*.ts`)
- [ ] Exclude pattern filters correctly
- [ ] "Hide filtered nodes" removes nodes (vs dimming)
- [ ] Node count updates correctly

### Hide Imports
- [ ] Checkbox toggles import node visibility

### Export PNG
- [ ] Button triggers save dialog
- [ ] Saved image contains visible nodes

### Code Preview
- [ ] Syntax highlighting renders correctly
- [ ] Referenced symbol is highlighted in snippet

### States
- [ ] Loading spinner shows while building graph
- [ ] Error message displays for invalid symbols

### Console
- [ ] No errors in webview DevTools (F12 in Extension Host)

## Notes

<!-- Any context, trade-offs, or areas you're unsure about -->
