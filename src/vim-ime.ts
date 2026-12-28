import { Compartment, Prec, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { latinExCommand } from './hangul';

// Lets Vim normal mode be driven while an IME is on (with Korean on, ㅐ acts as o).
//
// An IME composes only into editable elements, and its text cannot be cancelled from
// keydown. So outside insert mode the editor is made non-editable: the keys then arrive
// as plain keydown events, and non-Latin ones are resent as the Latin key at that position.

// The parts of the Vim adapter used here. Obsidian does not publish types for it.
interface VimAdapter {
	state: { vim?: { insertMode?: boolean } | null; overwrite?: boolean };
	on(event: 'vim-mode-change', handler: () => void): void;
	off(event: 'vim-mode-change', handler: () => void): void;
}
type VimView = EditorView & { cm?: VimAdapter };

// What Vim recorded in insert mode, for `.` and macros.
interface InsertRecord {
	changes: unknown[];
	maybeReset?: boolean;
}
export interface VimApi {
	handleKey(cm: VimAdapter, key: string): unknown;
	getVimGlobalState_?(): { macroModeState: { lastInsertModeChanges: InsertRecord } };
}

// Text typed through the IME without a break. Vim records every step of a composition
// (ㅎ, 하, 한), so the steps are replaced with the text they ended up as.
interface Run {
	from: number;
	text: string;
	before: unknown[];
	stale: boolean;
}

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
	private run: Run | undefined;

	constructor(
		private readonly view: VimView,
		private readonly getVim: () => VimApi | undefined,
	) {
		view.contentDOM.addEventListener('keydown', this.onKeydown, true);
		view.dom.addEventListener('keydown', this.onPromptKeydown, true);
		// The Vim adapter is not on the view yet while plugins are being created.
		window.setTimeout(this.attach, 0);
	}

	update(update: ViewUpdate) {
		if (this.view.cm !== this.cm) window.setTimeout(this.attach, 0);
		if (update.docChanged) this.trackRun(update);
		else if (update.selectionSet && !this.view.compositionStarted) this.endRun();
	}

	// Runs before Vim records the same update.
	private trackRun(update: ViewUpdate) {
		const record = this.getVim()?.getVimGlobalState_?.().macroModeState.lastInsertModeChanges;
		if (!record || !this.cm?.state.vim?.insertMode || this.cm.state.overwrite) {
			this.run = undefined;
			return;
		}
		let change: { from: number; to: number; text: string } | undefined;
		// With several cursors Vim records the first change only.
		update.changes.iterChanges((from, to, _fromB, _toB, text) => {
			change ??= { from, to, text: text.toString() };
		}, true);
		if (!change) return;
		const { from, to, text } = change;

		let run = this.run;
		const inside = run && from >= run.from && to <= run.from + run.text.length;
		// The last step of a composition can arrive after it has ended.
		if (!inside || !(this.view.compositionStarted || (text && to > from))) {
			this.endRun();
			if (!this.view.compositionStarted) return;
			run = {
				from,
				text,
				before: record.maybeReset ? [] : record.changes.slice(),
				stale: true,
			};
			this.run = run;
		} else if (run) {
			run.text = run.text.slice(0, from - run.from) + text + run.text.slice(to - run.from);
			run.stale = true;
		}
		queueMicrotask(this.fixRecord);
	}

	private readonly fixRecord = () => {
		const run = this.run;
		if (!run?.stale) return;
		run.stale = false;
		const record = this.getVim()?.getVimGlobalState_?.().macroModeState.lastInsertModeChanges;
		if (!record) return;
		record.changes = run.text ? [...run.before, run.text] : run.before.slice();
		record.maybeReset = false;
	};

	private endRun() {
		this.fixRecord();
		this.run = undefined;
	}

	destroy() {
		this.destroyed = true;
		this.cm?.off('vim-mode-change', this.onModeChange);
		this.view.contentDOM.removeEventListener('keydown', this.onKeydown, true);
		this.view.dom.removeEventListener('keydown', this.onPromptKeydown, true);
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

	// :ㅈ runs :w. Search prompts are left alone, since Hangul is a valid thing to search for.
	private readonly onPromptKeydown = (ev: KeyboardEvent) => {
		const input = ev.target as HTMLInputElement;
		if (ev.key !== 'Enter' || isComposing(ev) || !input.matches('.cm-vim-panel input')) return;
		if (input.parentElement?.textContent !== ':') return;
		input.value = latinExCommand(input.value);
	};

	private readonly onKeydown = (ev: KeyboardEvent) => {
		const vim = this.cm?.state.vim;
		if (!vim) return;

		if (vim.insertMode) {
			// While composing, the IME uses Escape to finish the text and Vim never sees it.
			if (isEscape(ev) && isComposing(ev)) {
				window.setTimeout(() => {
					if (this.cm?.state.vim?.insertMode) this.getVim()?.handleKey(this.cm, '<Esc>');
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

export function vimIme(getVim: () => VimApi | undefined): Extension {
	return [
		editable.of([]),
		// Keeps the editor focusable while it is not editable.
		EditorView.contentAttributes.of({ tabindex: '0' }),
		// Has to see each change before Vim does.
		Prec.highest(ViewPlugin.define((view) => new VimIme(view, getVim))),
	];
}
