import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
	files: 'out/test/**/*.test.js',
	workspaceFolder: './src/test/fixtures',
	installExtensions: ['Vue.volar'],
	mocha: {
		timeout: 60000,
	},
});
