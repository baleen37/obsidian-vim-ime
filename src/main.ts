import { Plugin } from 'obsidian';
import { vimIme, type VimApi } from './vim-ime';

declare global {
	interface Window {
		// Obsidian's built-in Vim mode. Not part of the public API.
		CodeMirrorAdapter?: { Vim?: VimApi };
	}
}

export default class VimImePlugin extends Plugin {
	onload() {
		this.registerEditorExtension(vimIme(() => window.CodeMirrorAdapter?.Vim));
	}
}
