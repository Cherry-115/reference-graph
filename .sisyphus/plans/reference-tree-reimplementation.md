# Reference Tree Extension - Reimplementation Plan

## Goal
Build a recursive reference tree that traces "who uses this?" hierarchically, working language-agnostically via LSP.

## Core Semantic Model
```
Symbol X is referenced at location L1 inside context A
  -> Context A is referenced at location L2 inside context B
    -> Context B is referenced at location L3 inside context C
      -> ...
```

Where "context" = function, method, class, or file (depending on what contains the reference).

---

## Implementation Phases

### Phase 1: Symbol Kind Detection (Foundation)
**Goal**: Determine if the selected symbol is "function-like" in a language-agnostic way.

**Approach**:
1. Get cursor position and document
2. Use `vscode.executeDocumentSymbolProvider` to get all symbols
3. Find the symbol whose `selectionRange` contains the cursor position
4. Check `symbol.kind` against function-like kinds:
   - `SymbolKind.Function` (11)
   - `SymbolKind.Method` (5)
   - `SymbolKind.Constructor` (8)

**Deliverable**: `getSymbolAtPosition(uri, position)` utility that returns `{ symbol: DocumentSymbol, isFunctionLike: boolean } | undefined`

**Verification**:
- Test on TypeScript function
- Test on TypeScript class method
- Test on TypeScript variable/constant
- Test on Python function
- Test on Go function

---

### Phase 2: Call Hierarchy Integration (Primary Path)
**Goal**: Use Call Hierarchy API when the symbol is function-like and Call Hierarchy is available.

**Approach**:
1. If `isFunctionLike`, try `vscode.prepareCallHierarchy`
2. If successful (returns items), use Call Hierarchy path:
   - Store `CallHierarchyItem` in tree node
   - On expand: use `vscode.provideIncomingCalls`
   - Each `CallHierarchyIncomingCall.from` becomes a child node
3. If Call Hierarchy fails/returns empty, fall back to Phase 3

**Deliverable**: 
- `CallHierarchyTreeProvider` class
- Seamless fallback detection

**Verification**:
- Test on TypeScript function -> should use Call Hierarchy
- Test on language without Call Hierarchy support -> should fall back gracefully

---

### Phase 3: References + DocumentSymbol Fallback
**Goal**: Handle non-function symbols and languages without Call Hierarchy support.

**Approach**:
1. Use `vscode.executeReferenceProvider` to find all references
2. For each reference location:
   - Use `vscode.executeDocumentSymbolProvider` on that file
   - Find the deepest symbol containing the reference position
   - If found: create child node with that symbol's `selectionRange`
   - If not found (module-level): create child node representing the FILE itself
3. Recurse: when expanding a child node, find references to THAT symbol

**Key Improvement over current implementation**:
- Include module-level references (represent as file nodes)
- Support all symbol kinds, not just functions

**Deliverable**:
- `ReferenceTreeProvider` class (improved)
- File-level node support

**Verification**:
- Test on constant/variable -> should show containing functions
- Test on class -> should show where instantiated
- Test on type/interface -> should show where used

---

### Phase 4: File/Module Reference Support
**Goal**: Allow tracing references to a file itself (e.g., Vue SFC imports).

**Approach**:
1. Detect if user invoked command on a file (not a symbol):
   - Could be from Explorer context menu
   - Could be on an `export default` or similar
2. Find the file's "main export" symbol:
   - Try `export default` first
   - Fall back to first exported symbol
   - Fall back to file's module symbol
3. Trace references to that symbol

**Alternative approach** (simpler):
- When user is on `export default`, use that as the starting symbol
- This naturally works with existing References API

**Deliverable**:
- Detection logic for "file-level" reference tracing
- Integration with existing tree provider

**Verification**:
- Test on Vue SFC `export default` -> should find importers
- Test on TypeScript index.ts exports -> should find importers

---

### Phase 5: Unified Tree Provider
**Goal**: Single tree provider that intelligently chooses the right strategy.

**Architecture**:
```
ReferenceTreeProvider
  |
  +-- detectSymbolType(position)
  |     -> { type: 'function' | 'variable' | 'class' | 'type' | 'file', symbol }
  |
  +-- if function && callHierarchyAvailable:
  |     -> useCallHierarchyStrategy()
  |
  +-- else:
        -> useReferencesStrategy()
```

**Node Types**:
- `FunctionNode` - represents a function/method (from Call Hierarchy or References)
- `SymbolNode` - represents a variable/class/type/etc
- `FileNode` - represents a file (for module-level references)

**Deliverable**:
- Unified `ReferenceTreeProvider`
- Clean strategy pattern

---

## Open Questions (To Resolve During Implementation)

1. **Cycle detection**: Current implementation uses position-based key. Is this sufficient?
2. **Performance**: Should we limit depth more aggressively for large codebases?
3. **Display**: How to visually distinguish function nodes vs variable nodes vs file nodes?
4. **Auto-expand**: Should first level be auto-expanded?

---

## Testing Strategy

### Manual Testing
- TypeScript: function, variable, class, type, file
- Python: function, variable, class (with Pylance)
- Go: function, variable, struct (with gopls)
- Vue SFC: component, export default

### Automated Testing (Future)
- Unit tests for symbol detection logic
- Integration tests with mock LSP responses

---

## Implementation Order

```
[Phase 1] -> [Phase 2] -> [Phase 3] -> [Phase 4] -> [Phase 5]
   |            |            |            |            |
   v            v            v            v            v
 Symbol      Call         Fallback      File        Unified
 Detection   Hierarchy    Strategy      Support     Provider
```

Each phase should be independently testable and mergeable.

---

## Success Criteria

1. **Language-agnostic**: Works on any language with LSP support
2. **Correct semantics**: "Who uses this?" traced recursively
3. **Graceful degradation**: Falls back intelligently when features unavailable
4. **File support**: Can trace file/module imports
5. **No hardcoded language logic**: Uses only LSP standard APIs
