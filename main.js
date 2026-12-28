const { Plugin } = require("obsidian");
const { Compartment, Prec } = require("@codemirror/state");
const { EditorView, ViewPlugin } = require("@codemirror/view");

// Lets Vim normal mode be driven with the Korean input source on (ㅐ acts as o).
//
// An IME composes only into editable elements, and its text cannot be cancelled from
// keydown. So outside insert mode the editor is made non-editable: the keys then arrive
// as plain keydown events, and Hangul ones are resent as the Latin key at that position.

const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;

function latinKey(ev) {
  if (ev.code === "Backquote" && ev.key === "₩") return "`";
  const letter = /^Key([A-Z])$/.exec(ev.code)?.[1];
  if (!letter || !(HANGUL.test(ev.key) || ev.key === "Process")) return null;
  return ev.shiftKey ? letter : letter.toLowerCase();
}

const isEscape = (ev) =>
  !ev.metaKey && !ev.altKey && !ev.shiftKey &&
  (ev.ctrlKey ? ev.code === "BracketLeft" : ev.code === "Escape");

const editable = new Compartment();
const readOnlyDom = Prec.highest([
  EditorView.editable.of(false),
  // Obsidian sets this attribute itself, which outranks the facet.
  EditorView.contentAttributes.of({ contenteditable: "false" }),
]);

const vimKorean = ViewPlugin.fromClass(class {
  constructor(view) {
    this.view = view;
    this.sync = () => {
      const vim = this.cm?.state?.vim;
      const want = !vim || !!vim.insertMode;
      if (this.destroyed || want === view.state.facet(EditorView.editable)) return;
      view.dispatch({ effects: editable.reconfigure(want ? [] : readOnlyDom) });
    };
    this.later = () => queueMicrotask(this.sync);
    this.onKey = (ev) => this.keydown(ev);
    view.contentDOM.addEventListener("keydown", this.onKey, true);
    window.setTimeout(() => this.attach(), 0);
  }

  update() {
    if (this.view.cm !== this.cm) window.setTimeout(() => this.attach(), 0);
  }

  attach() {
    if (this.destroyed || this.view.cm === this.cm) return;
    this.cm?.off("vim-mode-change", this.later);
    this.cm = this.view.cm;
    this.cm?.on("vim-mode-change", this.later);
    this.sync();
  }

  keydown(ev) {
    const vim = this.cm?.state?.vim;
    if (!vim) return;
    if (vim.insertMode) {
      // While composing, the IME uses Escape to finish the syllable and Vim never sees it.
      if (isEscape(ev) && (ev.isComposing || ev.keyCode === 229)) window.setTimeout(() => {
        if (this.cm?.state?.vim?.insertMode) window.CodeMirrorAdapter.Vim.handleKey(this.cm, "<Esc>");
      }, 10);
      return;
    }
    if (ev.metaKey || ev.altKey) return;
    const key = latinKey(ev);
    if (!key) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    ev.target.dispatchEvent(new KeyboardEvent("keydown", {
      key, code: ev.code, keyCode: ev.code === "Backquote" ? 192 : ev.code.charCodeAt(3),
      ctrlKey: ev.ctrlKey, shiftKey: ev.shiftKey, repeat: ev.repeat,
      bubbles: true, cancelable: true, composed: true,
    }));
  }

  destroy() {
    this.destroyed = true;
    this.cm?.off("vim-mode-change", this.later);
    this.view.contentDOM.removeEventListener("keydown", this.onKey, true);
  }
});

module.exports = class extends Plugin {
  onload() {
    this.registerEditorExtension([
      editable.of([]),
      // Keeps the editor focusable while it is not editable.
      EditorView.contentAttributes.of({ tabindex: "0" }),
      vimKorean,
    ]);
  }
};
