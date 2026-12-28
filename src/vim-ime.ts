import { Compartment, Prec, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';

// Lets Vim normal mode be driven while an IME is on (with Korean on, ㅐ acts as o).
//
// An IME composes only into editable elements, and its text cannot be cancelled from
// keydown. So outside insert mode the editor is made non-editable: the keys then arrive
// as plain keydown events, and non-Latin ones are resent as the Latin key at that position.

// The parts of the Vim adapter used here. Obsidian does not publish types for it.
interface VimAdapter {
	state: { vim?: { insertMode?: boolean } | null };
	on(event: 'vim-mode-change', handler: () => void): void;
	off(event: 'vim-mode-change', handler: () => void): void;
}
type VimView = EditorView & { cm?: VimAdapter };

export type LeaveInsertMode = (cm: VimAdapter) => void;

type Key = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>;

export function latinKey(ev: Key): string | null {
	if (ev.code === 'Backquote' && ev.key === '₩') return '`';
	const letter = /^Key([A-Z])$/.exec(ev.code)?.[1];
	if (!letter) return null;
	const nonLatin = ev.key === 'Process' || (ev.key.length === 1 && ev.key > '\x7f');
	if (!nonLatin) return null;
	return ev.shiftKey ? letter : letter.toLowerCase();
}

function isEscape(ev: KeyboardEvent): boolean {
	if (ev.metaKey || ev.altKey || ev.shiftKey) return false;
	return ev.ctrlKey ? ev.code === 'BracketLeft' : ev.code === 'Escape';
}

function isComposing(ev: KeyboardEvent): boolean {
	// 229 is the only sign that the IME took the key that starts or ends a composition.
	return ev.isComposing || ev.keyCode === 229;
}

const editable = new Compartment();
const notEditable = Prec.highest([
	EditorView.editable.of(false),
	// Obsidian sets this attribute itself, which outranks the facet.
	EditorView.contentAttributes.of({ contenteditable: 'false' }),
	// Obsidian lets text be selected only in editable elements. Without this, visual mode
	// shows no selection and text cannot be selected with the mouse or copied.
	EditorView.theme({ '& .cm-content': { userSelect: 'text' } }),
]);

class VimIme {
	private cm: VimAdapter | undefined;
	private destroyed = false;

	constructor(
		private readonly view: VimView,
		private readonly leaveInsertMode: LeaveInsertMode,
	) {
		view.contentDOM.addEventListener('keydown', this.onKeydown, true);
		// The Vim adapter is not on the view yet while plugins are being created.
		window.setTimeout(this.attach, 0);
	}

	update() {
		if (this.view.cm !== this.cm) window.setTimeout(this.attach, 0);
	}

	destroy() {
		this.destroyed = true;
		this.cm?.off('vim-mode-change', this.onModeChange);
		this.view.contentDOM.removeEventListener('keydown', this.onKeydown, true);
	}

	private readonly attach = () => {
		if (this.destroyed || this.view.cm === this.cm) return;
		this.cm?.off('vim-mode-change', this.onModeChange);
		this.cm = this.view.cm;
		this.cm?.on('vim-mode-change', this.onModeChange);
		this.sync();
	};

	// The event can fire inside an editor update, where dispatching is not allowed.
	private readonly onModeChange = () => queueMicrotask(this.sync);

	private readonly sync = () => {
		const vim = this.cm?.state.vim;
		const want = !vim || !!vim.insertMode;
		if (this.destroyed || want === this.view.state.facet(EditorView.editable)) return;
		this.view.dispatch({ effects: editable.reconfigure(want ? [] : notEditable) });
	};

	private readonly onKeydown = (ev: KeyboardEvent) => {
		const vim = this.cm?.state.vim;
		if (!vim) return;

		if (vim.insertMode) {
			// While composing, the IME uses Escape to finish the text and Vim never sees it.
			if (isEscape(ev) && isComposing(ev)) {
				window.setTimeout(() => {
					if (this.cm?.state.vim?.insertMode) this.leaveInsertMode(this.cm);
				}, 10);
			}
			return;
		}

		if (ev.metaKey || ev.altKey) return;
		const key = latinKey(ev);
		if (!key) return;
		ev.preventDefault();
		ev.stopImmediatePropagation();
		ev.target?.dispatchEvent(
			new KeyboardEvent('keydown', {
				key,
				code: ev.code,
				keyCode: ev.code === 'Backquote' ? 192 : ev.code.charCodeAt(3),
				ctrlKey: ev.ctrlKey,
				shiftKey: ev.shiftKey,
				repeat: ev.repeat,
				bubbles: true,
				cancelable: true,
				composed: true,
			}),
		);
	};
}

export function vimIme(leaveInsertMode: LeaveInsertMode): Extension {
	return [
		editable.of([]),
		// Keeps the editor focusable while it is not editable.
		EditorView.contentAttributes.of({ tabindex: '0' }),
		ViewPlugin.define((view) => new VimIme(view, leaveInsertMode)),
	];
}
