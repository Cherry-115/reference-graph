# VS Code Reference Graph Extension - Implementation Plan

## Overview

**目的**: VS Codeの「Find All References」機能を再帰的に実行し、依存グラフをTreeViewで可視化する拡張機能を作成する。

**方向性**: Incoming (誰がこのシンボルを参照しているか？)

**技術スタック**:
- VS Code Extension API
- TypeScript
- TreeView (TreeDataProvider) - 遅延読み込み対応

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    VS Code Extension                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌───────────────────┐                  │
│  │   Command    │───>│ ReferenceTreeView │                  │
│  │  (trigger)   │    │   DataProvider    │                  │
│  └──────────────┘    └─────────┬─────────┘                  │
│                                │                             │
│                                │ getChildren(node)           │
│                                ▼                             │
│                    ┌───────────────────────┐                │
│                    │ vscode.executeCommand │                │
│                    │ ('vscode.execute      │                │
│                    │  ReferenceProvider')  │                │
│                    └───────────┬───────────┘                │
│                                │                             │
│                                ▼                             │
│                    ┌───────────────────────┐                │
│                    │   Language Server     │                │
│                    │   (TypeScript, etc)   │                │
│                    └───────────────────────┘                │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Data Flow

```
1. User: カーソルを関数/クラス上に置いて、コマンド実行
                    │
                    ▼
2. Extension: 現在のカーソル位置からシンボル情報を取得
                    │
                    ▼
3. TreeView: ルートノードとして表示（展開可能）
                    │
                    ▼
4. User: ノードをクリックして展開
                    │
                    ▼
5. getChildren(): vscode.executeReferenceProvider を実行
                    │
                    ▼
6. 各参照箇所を子ノードとして返す（各ノードも展開可能）
                    │
                    ▼
7. 繰り返し（遅延読み込み）
```

---

## Core APIs Used

| API | Purpose |
|-----|---------|
| `vscode.commands.executeCommand('vscode.executeReferenceProvider', uri, position)` | 参照を取得 |
| `vscode.window.registerTreeDataProvider(viewId, provider)` | TreeView登録 |
| `vscode.TreeDataProvider<T>` | ツリーデータ提供 |
| `vscode.TreeItem` | 各ノードのUI表現 |
| `vscode.window.activeTextEditor` | 現在のエディタ取得 |
| `vscode.commands.registerCommand` | コマンド登録 |

---

## Implementation Steps

### Phase 1: Project Setup & Basic Structure
**Checkpoint: プロジェクトが正常にビルドされ、VS Codeで読み込める**

#### Step 1.1: Extension Scaffolding
```bash
# yo code で生成、または手動セットアップ
mkdir reference-graph
cd reference-graph
npm init -y
npm install -D @types/vscode typescript @vscode/vsce
```

#### Step 1.2: Project Structure
```
reference-graph/
├── src/
│   ├── extension.ts          # Entry point
│   ├── referenceTreeProvider.ts  # TreeDataProvider
│   ├── referenceNode.ts      # TreeItem wrapper
│   └── types.ts              # Type definitions
├── package.json              # Extension manifest
├── tsconfig.json
└── .vscodeignore
```

#### Step 1.3: package.json Configuration
```json
{
  "name": "reference-graph",
  "displayName": "Reference Graph",
  "description": "Visualize recursive references as a tree",
  "version": "0.0.1",
  "engines": { "vscode": "^1.80.0" },
  "categories": ["Visualization"],
  "activationEvents": [],
  "main": "./out/extension.js",
  "contributes": {
    "commands": [
      {
        "command": "referenceGraph.showReferences",
        "title": "Show Reference Graph"
      }
    ],
    "views": {
      "explorer": [
        {
          "id": "referenceGraphView",
          "name": "Reference Graph"
        }
      ]
    },
    "menus": {
      "editor/context": [
        {
          "command": "referenceGraph.showReferences",
          "when": "editorHasReferenceProvider",
          "group": "navigation"
        }
      ]
    }
  }
}
```

#### Step 1.4: Basic Extension Entry Point
```typescript
// src/extension.ts
import * as vscode from 'vscode';
import { ReferenceTreeProvider } from './referenceTreeProvider';

export function activate(context: vscode.ExtensionContext) {
    const treeProvider = new ReferenceTreeProvider();
    
    // Register TreeView
    vscode.window.registerTreeDataProvider('referenceGraphView', treeProvider);
    
    // Register Command
    const showReferencesCmd = vscode.commands.registerCommand(
        'referenceGraph.showReferences',
        () => treeProvider.setRootFromCurrentPosition()
    );
    
    context.subscriptions.push(showReferencesCmd);
}

export function deactivate() {}
```

**Verification**:
- [ ] `npm run compile` が成功
- [ ] F5でExtension Development Hostが起動
- [ ] "Reference Graph" viewがExplorerに表示される

---

### Phase 2: Basic Reference Fetching
**Checkpoint: 現在位置の参照が1階層分取得できる**

#### Step 2.1: ReferenceNode Class
```typescript
// src/referenceNode.ts
import * as vscode from 'vscode';

export class ReferenceNode extends vscode.TreeItem {
    constructor(
        public readonly location: vscode.Location,
        public readonly symbolName: string,
        public readonly isRoot: boolean = false
    ) {
        super(
            symbolName,
            vscode.TreeItemCollapsibleState.Collapsed
        );
        
        this.description = this.getDescription();
        this.tooltip = this.getTooltip();
        this.contextValue = 'referenceNode';
        
        // Click to navigate to location
        this.command = {
            command: 'vscode.open',
            title: 'Go to Reference',
            arguments: [
                location.uri,
                { selection: location.range }
            ]
        };
    }
    
    private getDescription(): string {
        const path = vscode.workspace.asRelativePath(this.location.uri);
        const line = this.location.range.start.line + 1;
        return `${path}:${line}`;
    }
    
    private getTooltip(): string {
        return `${this.symbolName}\n${this.location.uri.fsPath}\nLine ${this.location.range.start.line + 1}`;
    }
}
```

#### Step 2.2: ReferenceTreeProvider
```typescript
// src/referenceTreeProvider.ts
import * as vscode from 'vscode';
import { ReferenceNode } from './referenceNode';

export class ReferenceTreeProvider implements vscode.TreeDataProvider<ReferenceNode> {
    private _onDidChangeTreeData = new vscode.EventEmitter<ReferenceNode | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    
    private rootNode: ReferenceNode | undefined;
    
    async setRootFromCurrentPosition(): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor');
            return;
        }
        
        const position = editor.selection.active;
        const uri = editor.document.uri;
        const wordRange = editor.document.getWordRangeAtPosition(position);
        const symbolName = wordRange 
            ? editor.document.getText(wordRange) 
            : 'Unknown';
        
        this.rootNode = new ReferenceNode(
            new vscode.Location(uri, position),
            symbolName,
            true
        );
        
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: ReferenceNode): vscode.TreeItem {
        return element;
    }
    
    async getChildren(element?: ReferenceNode): Promise<ReferenceNode[]> {
        if (!element) {
            // Return root node
            return this.rootNode ? [this.rootNode] : [];
        }
        
        // Fetch references for this node
        return this.fetchReferences(element);
    }
    
    private async fetchReferences(node: ReferenceNode): Promise<ReferenceNode[]> {
        const references = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeReferenceProvider',
            node.location.uri,
            node.location.range.start
        );
        
        if (!references || references.length === 0) {
            return [];
        }
        
        // Filter out the node itself (self-reference)
        const filtered = references.filter(ref => 
            !(ref.uri.toString() === node.location.uri.toString() &&
              ref.range.start.line === node.location.range.start.line)
        );
        
        // Convert to ReferenceNodes
        return Promise.all(filtered.map(async ref => {
            const symbolName = await this.getSymbolNameAtLocation(ref);
            return new ReferenceNode(ref, symbolName);
        }));
    }
    
    private async getSymbolNameAtLocation(location: vscode.Location): Promise<string> {
        try {
            const doc = await vscode.workspace.openTextDocument(location.uri);
            const wordRange = doc.getWordRangeAtPosition(location.range.start);
            return wordRange ? doc.getText(wordRange) : 'unknown';
        } catch {
            return 'unknown';
        }
    }
}
```

**Verification**:
- [ ] カーソル位置でコマンド実行 → ルートノードが表示
- [ ] ルートノードを展開 → 参照一覧が表示
- [ ] 参照をクリック → 該当箇所にジャンプ

---

### Phase 3: Recursive References & Cycle Detection
**Checkpoint: 再帰的に参照を辿れる、循環参照で無限ループしない**

#### Step 3.1: Add Visited Tracking
```typescript
// src/referenceTreeProvider.ts (updated)
export class ReferenceTreeProvider implements vscode.TreeDataProvider<ReferenceNode> {
    // ... existing code ...
    
    // Track visited locations to prevent cycles
    private visitedLocations = new Set<string>();
    
    private locationToKey(location: vscode.Location): string {
        return `${location.uri.toString()}:${location.range.start.line}:${location.range.start.character}`;
    }
    
    async setRootFromCurrentPosition(): Promise<void> {
        // Reset visited set when starting fresh
        this.visitedLocations.clear();
        // ... rest of existing code ...
    }
    
    private async fetchReferences(node: ReferenceNode): Promise<ReferenceNode[]> {
        const nodeKey = this.locationToKey(node.location);
        
        // Mark as visited
        this.visitedLocations.add(nodeKey);
        
        const references = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeReferenceProvider',
            node.location.uri,
            node.location.range.start
        );
        
        if (!references || references.length === 0) {
            return [];
        }
        
        // Filter out already visited and self-references
        const filtered = references.filter(ref => {
            const refKey = this.locationToKey(ref);
            return !this.visitedLocations.has(refKey);
        });
        
        return Promise.all(filtered.map(async ref => {
            const symbolName = await this.getSymbolNameAtLocation(ref);
            return new ReferenceNode(ref, symbolName);
        }));
    }
}
```

#### Step 3.2: Add Max Depth Configuration
```json
// package.json - contributes.configuration
"configuration": {
    "title": "Reference Graph",
    "properties": {
        "referenceGraph.maxDepth": {
            "type": "number",
            "default": 10,
            "description": "Maximum depth for reference traversal"
        }
    }
}
```

```typescript
// src/referenceNode.ts (add depth tracking)
export class ReferenceNode extends vscode.TreeItem {
    constructor(
        public readonly location: vscode.Location,
        public readonly symbolName: string,
        public readonly depth: number = 0,
        public readonly isRoot: boolean = false
    ) {
        const maxDepth = vscode.workspace.getConfiguration('referenceGraph').get<number>('maxDepth', 10);
        
        super(
            symbolName,
            depth >= maxDepth 
                ? vscode.TreeItemCollapsibleState.None 
                : vscode.TreeItemCollapsibleState.Collapsed
        );
        // ... rest ...
    }
}
```

**Verification**:
- [ ] 子ノードを展開 → さらに孫ノードが表示
- [ ] 循環参照があるコードで試す → 無限ループしない
- [ ] maxDepth設定を変更 → 動作に反映される

---

### Phase 4: UX Improvements
**Checkpoint: 使いやすいUIが完成**

#### Step 4.1: Add Icons
```typescript
// src/referenceNode.ts
this.iconPath = new vscode.ThemeIcon(
    this.isRoot ? 'symbol-method' : 'references'
);
```

#### Step 4.2: Add Refresh Command
```json
// package.json
"commands": [
    {
        "command": "referenceGraph.refresh",
        "title": "Refresh Reference Graph",
        "icon": "$(refresh)"
    }
],
"menus": {
    "view/title": [
        {
            "command": "referenceGraph.refresh",
            "when": "view == referenceGraphView",
            "group": "navigation"
        }
    ]
}
```

#### Step 4.3: Add Loading State
```typescript
// Show progress while fetching
private async fetchReferencesWithProgress(node: ReferenceNode): Promise<ReferenceNode[]> {
    return vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: `Finding references for ${node.symbolName}...`,
            cancellable: true
        },
        async (progress, token) => {
            if (token.isCancellationRequested) {
                return [];
            }
            return this.fetchReferences(node);
        }
    );
}
```

#### Step 4.4: Add Context Line Preview
```typescript
// src/referenceNode.ts - show code snippet in tooltip
private async getTooltipWithPreview(): Promise<vscode.MarkdownString> {
    const doc = await vscode.workspace.openTextDocument(this.location.uri);
    const line = doc.lineAt(this.location.range.start.line);
    
    const md = new vscode.MarkdownString();
    md.appendCodeblock(line.text.trim(), doc.languageId);
    md.appendMarkdown(`\n\n${vscode.workspace.asRelativePath(this.location.uri)}:${this.location.range.start.line + 1}`);
    
    return md;
}
```

**Verification**:
- [ ] アイコンが表示される
- [ ] Refreshボタンが動作
- [ ] ローディング表示が出る
- [ ] ツールチップにコードプレビューが表示

---

### Phase 5: Testing & Edge Cases
**Checkpoint: 安定して動作する**

#### Step 5.1: Test Cases
- [ ] TypeScriptファイルで動作確認
- [ ] JavaScriptファイルで動作確認
- [ ] Pythonファイルで動作確認（要Python extension）
- [ ] 参照がない場合のハンドリング
- [ ] 大量の参照がある場合のパフォーマンス
- [ ] ファイルが開いていない場合
- [ ] ワークスペース外のファイル参照

#### Step 5.2: Error Handling
```typescript
private async fetchReferences(node: ReferenceNode): Promise<ReferenceNode[]> {
    try {
        const references = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeReferenceProvider',
            node.location.uri,
            node.location.range.start
        );
        // ... process ...
    } catch (error) {
        vscode.window.showErrorMessage(`Failed to fetch references: ${error}`);
        return [];
    }
}
```

**Verification**:
- [ ] 各言語で動作確認
- [ ] エラー時に適切なメッセージ表示
- [ ] パフォーマンス問題なし

---

## Future Enhancements (Phase 2+)

### Graph Visualization (Webview + React Flow)
優先度: 低（TreeViewで十分機能する場合）

```
1. Webview Panel作成
2. React + React Flow セットアップ  
3. Extension ⇔ Webview 通信
4. ノードクリックでエディタにジャンプ
```

### Additional Features
- [ ] Export to DOT/Graphviz format
- [ ] Search/filter in tree
- [ ] Bookmark specific paths
- [ ] Compare reference graphs
- [ ] Call hierarchy integration (`vscode.provideIncomingCalls`)

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| LSPが参照を返さない言語がある | ドキュメントで対応言語を明記、エラーメッセージ表示 |
| 大規模コードベースで遅い | maxDepth制限、キャンセル可能に |
| 循環参照で無限ループ | visited set で追跡 |
| メモリ使用量増大 | 遅延読み込み（展開時のみ取得） |

---

## Verification Checkpoints Summary

| Phase | Checkpoint |
|-------|------------|
| 1 | プロジェクトがビルドされ、TreeViewが表示される |
| 2 | 1階層の参照が取得・表示できる |
| 3 | 再帰的に参照を辿れる、循環参照で止まる |
| 4 | UXが完成（アイコン、リフレッシュ、プレビュー） |
| 5 | 各言語でテスト完了、エラーハンドリング完備 |

---

## Estimated Timeline

| Phase | Estimated Time |
|-------|----------------|
| Phase 1: Setup | 30分 |
| Phase 2: Basic References | 1時間 |
| Phase 3: Recursive + Cycle | 30分 |
| Phase 4: UX | 1時間 |
| Phase 5: Testing | 1時間 |
| **Total** | **4時間** |

---

## Quick Start Commands

```bash
# プロジェクト作成
mkdir reference-graph && cd reference-graph
npm init -y
npm install -D @types/vscode typescript

# ビルド
npx tsc

# デバッグ実行
# VS Codeで F5

# パッケージ化
npx vsce package
```
