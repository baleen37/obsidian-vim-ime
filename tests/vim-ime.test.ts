// @vitest-environment jsdom
import { EditorView } from '@codemirror/view';
import { Vim, vim } from '@replit/codemirror-vim';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { latinExCommand } from '../src/hangul';
import { latinKey, vimIme, type VimApi } from '../src/vim-ime';

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

// jsdom has no layout, and CodeMirror measures the cursor.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;

let view: EditorView;

async function press(key: string, code: string, init: KeyboardEventInit = {}) {
	view.contentDOM.dispatchEvent(
		new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true, ...init }),
	);
	await wait();
}
const line = () => view.state.doc.lineAt(view.state.selection.main.head).number;
const editable = () => view.contentDOM.getAttribute('contenteditable');

describe('latinKey', () => {
	it.each([
		['ㅐ', 'KeyO', false, 'o'],
		['ㅒ', 'KeyO', true, 'O'],
		['ч', 'KeyX', false, 'x'],
		['Process', 'KeyJ', false, 'j'],
		['₩', 'Backquote', false, '`'],
		['a', 'KeyQ', false, null], // Latin layouts such as AZERTY stay as typed
		['Escape', 'Escape', false, null],
		['1', 'Digit1', false, null],
	])('%s on %s (shift %s) is %s', (key, code, shiftKey, want) => {
		expect(latinKey({ key, code, shiftKey })).toBe(want);
	});
});

describe('latinExCommand', () => {
	it.each([
		['ㅈ', 'w'],
		['ㄴㅐㄳ', 'sort'],
		['내ㄱㅅ', 'sort'],
		['ㅜㅐㅚ', 'nohl'],
		['%ㄴ/한글/글/', '%s/한글/글/'],
		['2,4ㅇ', '2,4d'],
		["'<,'>ㅇ", "'<,'>d"],
		['s/한/글/', 's/한/글/'],
		['w', 'w'],
	])('%s is %s', (typed, want) => {
		expect(latinExCommand(typed)).toBe(want);
	});
});

describe('editor', () => {
	beforeEach(async () => {
		view = new EditorView({
			doc: 'one\ntwo\nthree',
			extensions: [vim(), vimIme(() => Vim as unknown as VimApi)],
			parent: document.body,
		});
		await wait();
	});
	afterEach(() => view.destroy());

	it('is editable only in insert mode', async () => {
		expect(editable()).toBe('false');
		await press('ㅑ', 'KeyI');
		expect(editable()).toBe('true');
		await press('Escape', 'Escape', { keyCode: 27 });
		expect(editable()).toBe('false');
	});

	it('moves and edits with Korean keys', async () => {
		// j and k need a real layout, which jsdom does not have.
		await press('ㅎ', 'KeyG', { shiftKey: true });
		expect(line()).toBe(3);
		await press('ㅎ', 'KeyG');
		await press('ㅎ', 'KeyG');
		expect(line()).toBe(1);
		await press('ㅐ', 'KeyO');
		expect(view.state.doc.toString()).toBe('one\n\ntwo\nthree');
		expect(editable()).toBe('true');
	});

	it('keeps text selectable while it is not editable', () => {
		const style = document.head.appendChild(document.createElement('style'));
		style.textContent = 'body { user-select: none }';
		expect(editable()).toBe('false');
		expect(getComputedStyle(view.contentDOM).getPropertyValue('user-select')).toBe('text');
		style.remove();
	});

	it('leaves insert mode when the IME swallows Escape', async () => {
		await press('ㅑ', 'KeyI');
		await press('Process', 'Escape', { keyCode: 229, isComposing: true });
		expect(editable()).toBe('false');
	});

	it('leaves typing alone in insert mode', async () => {
		await press('ㅑ', 'KeyI');
		const ev = new KeyboardEvent('keydown', { key: 'ㅓ', code: 'KeyJ', bubbles: true, cancelable: true });
		view.contentDOM.dispatchEvent(ev);
		expect(ev.defaultPrevented).toBe(false);
		expect(line()).toBe(1);
	});
});
