import { Plugin } from 'obsidian';
import { vimIme } from './vim-ime';

declare global {
	interface Window {
		// Obsidian's built-in Vim mode. Not part of the public API.
		CodeMirrorAdapter?: { Vim?: { handleKey(cm: unknown, key: string): void } };
	}
}

export default class VimImePlugin extends Plugin {
	onload() {
		this.registerEditorExtension(
			vimIme((cm) => window.CodeMirrorAdapter?.Vim?.handleKey(cm, '<Esc>')),
		);
	}
}
