# Reference Graph

[English](README.md) | [日本語](README.ja.md) | 简体中文

将代码引用可视化为交互式图表。

![Reference Graph Demo](screenshot.gif)

## 功能

- **交互式图表视图**: 使用 React Flow 将符号的所有引用显示为连接的图表
- **代码预览**: 每个节点显示引用位置前后3行的语法高亮代码片段
- **符号高亮**: 在代码片段中高亮显示被引用的符号
- **智能布局**: 使用 ELKjs 进行考虑节点大小的自动图表布局
- **文件过滤**: 使用 glob 模式过滤节点（例如：`src/**/*.ts`、`**/test/**`）
- **导出 PNG**: 将当前图表视图保存为 PNG 图片
- **点击导航**: 点击任意节点跳转到编辑器中的对应位置

## 使用方法

1. 将光标放在函数、变量或其他符号上
2. 右键点击并选择「Show Reference Graph」，或使用命令面板
3. 图表将显示在侧边面板中，展示所有引用

### 过滤节点

使用左上角的过滤面板聚焦特定文件：
- **Files to include**: 仅显示匹配的文件（例如：`src/**/*.ts`）
- **Files to exclude**: 隐藏匹配的文件（例如：`**/node_modules/**`）
- **Hide filtered nodes**: 切换为完全移除不匹配的节点（而不是将其变暗）

模式使用 glob 语法 — `**` 匹配任意目录深度，`*` 匹配任意文件名。

### 导出为 PNG

点击右上角的 **Export PNG** 按钮，将当前图表视图保存为图片。

## 系统要求

- VS Code 1.80.0 或更高版本
- 支持「查找所有引用」的语言服务器

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
