# Reference Graph - Agent Instructions

VS Code extension that visualizes code references as an interactive graph.

## Commands

```bash
npm install && cd webview-ui && npm install && cd ..  # Install deps
npm run build          # Build all (extension + webview)
npm run watch          # Watch mode (extension only)
npm run lint           # ESLint
npm run test           # Run tests
```

Debug: Press F5 in VS Code to launch Extension Development Host.

## Project Layout

| Area | Entry Point | Look Here For |
|------|-------------|---------------|
| Extension | `src/extension.ts` | Command registration, activation |
| Graph logic | `src/graph/GraphBuilder.ts` | Reference traversal, node/edge building |
| File refs | `src/fileReferences/` | File reference provider architecture |
| Webview host | `src/webview/WebviewProvider.ts` | Panel creation, message handling |
| React app | `webview-ui/src/App.tsx` | UI state, message reception |
| Graph UI | `webview-ui/src/components/ReferenceGraph.tsx` | React Flow setup |
| Layout | `webview-ui/src/hooks/useElkLayout.ts` | ELK.js configuration |
| Types | `src/graph/types.ts` | All shared type definitions |

## Architecture Notes

- **Two runtimes**: Extension (Node.js) and Webview (Chromium) communicate via `postMessage`
- **Dual traversal strategy**: Call Hierarchy API for functions, References API for other symbols
- **File reference providers**: Language-agnostic architecture with priority-based selection (see below)
- **Build outputs**: `out/extension.js` (extension) + `out/webview-assets/` (webview bundle)

For details, read the source files directly. Types and data flow are self-documenting.

### File Reference Provider Architecture

The file reference feature uses a provider pattern for language-specific optimizations:

| Component | Path | Purpose |
|-----------|------|---------|
| Interface | `src/fileReferences/types.ts` | `FileReferenceProvider` contract |
| Registry | `src/fileReferences/FileReferenceRegistry.ts` | Singleton, priority-based selection |
| Resolver | `src/fileReferences/FileReferenceResolver.ts` | Entry point for lookups |
| Generic | `src/fileReferences/providers/GenericFileReferenceProvider.ts` | Fallback (priority: -10) |
| TypeScript | `src/fileReferences/providers/TypeScriptFileReferenceProvider.ts` | TS/JS optimized (priority: 10) |

**Adding a new provider:**
1. Implement `FileReferenceProvider` interface
2. Register in `src/fileReferences/providers/index.ts`
3. Higher priority wins when multiple providers match

## Documentation Rules (CRITICAL)

**Single Source of Truth:**
- `README.md` — User-facing documentation (features, usage, shortcuts)
- `AGENTS.md` — Agent workflow instructions (this file)
- `package.json` — Extension manifest, commands, configuration schema

**When to update what:**
| Change | Update |
|--------|--------|
| New user-facing feature | `README.md` |
| New command or config option | `package.json` contributes section |
| New npm script | `package.json` scripts section |
| Changed project structure | `AGENTS.md` Project Layout table |
| Internal refactoring | Nothing (code is the documentation) |

**Never duplicate information across files.** If something is defined in code (types, config), point to the file instead of copying content.

## Workflow Guidelines

1. **Read before writing** — Check existing patterns in similar files before adding new code
2. **Types are contracts** — `src/graph/types.ts` defines Extension↔Webview protocol. Change carefully.
3. **Test manually** — F5 debug, place cursor on a symbol, right-click "Show Reference Graph"
4. **Build both** — After webview changes, run `npm run build` (not just `build:extension`)
