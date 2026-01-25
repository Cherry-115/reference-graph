# Contributing to Reference Graph

PRs are welcome! This document explains how to contribute effectively.

For commands and project structure, see **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**.

## Writing Tests

### General Guidelines

- **Add to existing test suites** when extending existing functionality
- **Create new fixtures** when testing new languages or patterns
- **Follow existing patterns** — look at similar tests for reference

### Fixture Structure

Fixtures live in `src/test/fixtures/`. Each fixture directory should be self-contained:

```
src/test/fixtures/
├── file-references/        # TypeScript file import tests
│   ├── core.ts
│   ├── consumer.ts
│   ├── anotherConsumer.ts
│   └── tsconfig.json
├── vue-file-references/    # Vue file import tests
│   ├── core.vue
│   ├── consumer.vue
│   ├── anotherConsumer.vue
│   ├── tsconfig.json
│   └── package.json
└── symbol-references/      # Symbol reference tests
    ├── utils.ts
    ├── service.ts
    ├── config.ts
    └── tsconfig.json
```

**When adding a new language provider**, create a corresponding fixture directory with:
- Sample source files demonstrating import/export patterns
- Necessary config files (`tsconfig.json`, `package.json`, etc.)
- At least 3 files to test the reference chain (root → consumer → leaf)

### Test Pattern

```typescript
suite('MyLanguage FileReferenceResolver Test Suite', function () {
    this.timeout(30000);  // Language servers need time

    suiteSetup(async () => {
        registerBuiltinProviders();
        await waitForLanguageServer();  // Wait for relevant extension
        // Open fixture files to trigger language server
    });

    test('finds files that import core file', async () => {
        const resolver = new FileReferenceResolver();
        const coreUri = vscode.Uri.file(path.join(fixturesPath, 'core.xyz'));

        const references = await resolver.findFileReferences(coreUri);
        const referringFiles = references.map(r => path.basename(r.uri.fsPath)).sort();

        assert.deepStrictEqual(referringFiles, ['consumer.xyz', 'other.xyz']);
    });
});
```

## Adding a New Language Provider

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#adding-a-new-provider) for the implementation guide.

**After implementing, add tests:**

1. Create fixture directory: `src/test/fixtures/mylang-file-references/`
2. Add test cases to `src/test/fileReferences.test.ts` or create a new test file
3. Test with real-world code, not just fixtures

## Code Style

- Run `npm run lint:all` before committing
- Follow existing patterns in the codebase
- TypeScript strict mode is enabled

## Questions?

Open an issue if you have questions or want to discuss a feature before implementing.
