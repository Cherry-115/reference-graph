import * as assert from 'assert';

import * as vscode from 'vscode';
import { WebviewProvider } from '../webview/WebviewProvider';

suite('Extension Test Suite', () => {
	vscode.window.showInformationMessage('Start all tests.');

	test('Sample test', () => {
		assert.strictEqual(-1, [1, 2, 3].indexOf(5));
		assert.strictEqual(-1, [1, 2, 3].indexOf(0));
	});
});

suite('WebviewProvider Message Handling', () => {
	let provider: WebviewProvider;
	let originalShowSaveDialog: typeof vscode.window.showSaveDialog;
	let originalShowInformationMessage: typeof vscode.window.showInformationMessage;
	let originalShowErrorMessage: typeof vscode.window.showErrorMessage;

	let showSaveDialogCalls: any[] = [];
	let showInformationMessageCalls: any[] = [];
	let showErrorMessageCalls: any[] = [];

	setup(() => {
		const extensionUri = vscode.Uri.file('/test/extension');
		provider = new WebviewProvider(extensionUri);

		originalShowSaveDialog = vscode.window.showSaveDialog;
		originalShowInformationMessage = vscode.window.showInformationMessage;
		originalShowErrorMessage = vscode.window.showErrorMessage;

		showSaveDialogCalls = [];
		showInformationMessageCalls = [];
		showErrorMessageCalls = [];

		(vscode.window as any).showSaveDialog = async (options: any) => {
			showSaveDialogCalls.push(options);
			return showSaveDialogCalls[showSaveDialogCalls.length - 1]._mockResult;
		};

		(vscode.window as any).showInformationMessage = (message: string) => {
			showInformationMessageCalls.push(message);
		};

		(vscode.window as any).showErrorMessage = (message: string) => {
			showErrorMessageCalls.push(message);
		};
	});

	teardown(() => {
		vscode.window.showSaveDialog = originalShowSaveDialog;
		vscode.window.showInformationMessage = originalShowInformationMessage;
		vscode.window.showErrorMessage = originalShowErrorMessage;
	});

	test('handleMessage accepts saveImage message type', async () => {
		const base64ImageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
		const filename = 'test-graph.png';

		const mockPanel = {
			webview: {
				postMessage: () => {},
				onDidReceiveMessage: () => {},
				html: ''
			},
			reveal: () => {},
			onDidDispose: () => {},
			dispose: () => {}
		} as any;

		(provider as any).panel = mockPanel;

		(vscode.window.showSaveDialog as any)._mockResult = undefined;

		(provider as any).handleMessage({
			type: 'saveImage',
			imageData: base64ImageData,
			filename: filename
		});

		await new Promise(resolve => setTimeout(resolve, 100));

		assert.strictEqual(showSaveDialogCalls.length, 1, 'showSaveDialog should be called for saveImage message');
		const dialogOptions = showSaveDialogCalls[0];
		assert.strictEqual(dialogOptions.filters?.['PNG Images'][0], 'png', 'Filter should be PNG');
		assert.ok(dialogOptions.defaultUri?.fsPath.includes(filename), 'Default URI should include filename');
	});

	test('handleMessage silently returns when user cancels save dialog', async () => {
		const base64ImageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
		const filename = 'test-graph.png';

		(vscode.window.showSaveDialog as any)._mockResult = undefined;

		const mockPanel = {
			webview: {
				postMessage: () => {},
				onDidReceiveMessage: () => {},
				html: ''
			},
			reveal: () => {},
			onDidDispose: () => {},
			dispose: () => {}
		} as any;

		(provider as any).panel = mockPanel;

		(provider as any).handleMessage({
			type: 'saveImage',
			imageData: base64ImageData,
			filename: filename
		});

		await new Promise(resolve => setTimeout(resolve, 100));

		assert.strictEqual(showErrorMessageCalls.length, 0, 'showErrorMessage should not be called on cancel');
		assert.strictEqual(showInformationMessageCalls.length, 0, 'showInformationMessage should not be called on cancel');
	});

	test('handleMessage calls showSaveDialog with PNG filter', async () => {
		const base64ImageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
		const filename = 'reference-graph-1234567890.png';

		(vscode.window.showSaveDialog as any)._mockResult = undefined;

		const mockPanel = {
			webview: {
				postMessage: () => {},
				onDidReceiveMessage: () => {},
				html: ''
			},
			reveal: () => {},
			onDidDispose: () => {},
			dispose: () => {}
		} as any;

		(provider as any).panel = mockPanel;

		(provider as any).handleMessage({
			type: 'saveImage',
			imageData: base64ImageData,
			filename: filename
		});

		await new Promise(resolve => setTimeout(resolve, 100));

		assert.strictEqual(showSaveDialogCalls.length, 1, 'showSaveDialog should be called');
		const options = showSaveDialogCalls[0];
		assert.ok(options.filters, 'showSaveDialog should have filters');
		assert.ok(options.filters['PNG Images'], 'PNG Images filter should exist');
		assert.strictEqual(options.filters['PNG Images'][0], 'png', 'PNG filter should be png');
	});
});
