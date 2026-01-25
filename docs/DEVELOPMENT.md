# Development Guide

## Commands

```bash
npm install && cd webview-ui && npm install && cd ..  # Install deps
npm run build          # Build all (extension + webview)
npm run watch          # Watch mode (extension only)
npm run lint           # ESLint
npm run lint:all       # ESLint (extension + webview)
npm run test           # Run tests
```

**Debug**: Press F5 in VS Code to launch Extension Development Host.

## Project Structure

| Area | Entry Point | Description |
|------|-------------|-------------|
| Extension | `src/extension.ts` | Command registration, activation |
| Graph logic | `src/graph/GraphBuilder.ts` | Reference traversal, node/edge building |
| File refs | `src/fileReferences/` | File reference provider architecture |
| Webview host | `src/webview/WebviewProvider.ts` | Panel creation, message handling |
| React app | `webview-ui/src/App.tsx` | UI state, message reception |
| Graph UI | `webview-ui/src/components/ReferenceGraph.tsx` | React Flow setup |
| Layout | `webview-ui/src/hooks/useElkLayout.ts` | ELK.js configuration |
| Types | `src/graph/types.ts` | All shared type definitions |
| Tests | `src/test/`, `webview-ui/src/**/__tests__/` | Test files |
| Fixtures | `src/test/fixtures/` | Test fixture files |

## Architecture

- **Two runtimes**: Extension (Node.js) and Webview (Chromium) communicate via `postMessage`
- **Dual traversal strategy**: Call Hierarchy API for functions, References API for other symbols
- **File reference providers**: Language-agnostic architecture with priority-based selection
- **Build outputs**: `out/extension.js` (extension) + `out/webview-assets/` (webview bundle)

## File Reference Provider Architecture

The file reference feature uses a provider pattern for language-specific optimizations:

| Component | Path | Purpose |
|-----------|------|---------|
| Interface | `src/fileReferences/types.ts` | `FileReferenceProvider` contract |
| Registry | `src/fileReferences/FileReferenceRegistry.ts` | Singleton, priority-based selection |
| Resolver | `src/fileReferences/FileReferenceResolver.ts` | Entry point for lookups |
| Generic | `src/fileReferences/providers/GenericFileReferenceProvider.ts` | Fallback (priority: -10) |
| TypeScript | `src/fileReferences/providers/TypeScriptFileReferenceProvider.ts` | TS/JS optimized (priority: 10) |

### Adding a New Provider

1. Create `src/fileReferences/providers/MyLanguageFileReferenceProvider.ts`:

```typescript
import * as vscode from 'vscode';
import type { FileReferenceProvider, FileReferenceResult } from '../types';

export class MyLanguageFileReferenceProvider implements FileReferenceProvider {
    readonly id = 'mylanguage';
    readonly supportedLanguageIds = ['mylang'];  // vscode languageId
    readonly priority = 10;  // Higher than generic (-10)

    async findFileReferences(
        uri: vscode.Uri,
        token?: vscode.CancellationToken
    ): Promise<FileReferenceResult[]> {
        // Implementation
    }
}
```

2. Register in `src/fileReferences/providers/index.ts`

3. Add tests and fixtures (see [CONTRIBUTING.md](../CONTRIBUTING.md))

### Priority Guidelines

| Priority | Use Case |
|----------|----------|
| 10+ | Language-specific optimized provider |
| 0 | Default |
| -10 | Generic fallback |
