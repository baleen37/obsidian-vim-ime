# Vim IME

Use Obsidian's Vim normal mode without switching off your input method. With Korean on, `ㅐ` acts as `o` and `ㅓ` as `j`.

The input source is never changed, so you can press `ㅐ` to open a line and keep typing in Korean.

[한국어 설명](#한국어)

## Install

Install **Vim IME** from [Community plugins](https://community.obsidian.md/plugins/vim-ime) in Obsidian. It needs Obsidian 1.16.2 or later.

By hand: download `main.js` and `manifest.json` from the [latest release](https://github.com/baleen37/obsidian-vim-ime/releases/latest) into `<vault>/.obsidian/plugins/vim-ime/`, then turn on **Vim IME** in **Settings → Community plugins**.

**Settings → Editor → Vim key bindings** must be on. The plugin has no settings of its own.

## How it works

An input method composes text only in editable elements. Outside insert mode the plugin makes the editor non-editable, so keys arrive uncomposed, and resends non-Latin letters as the Latin key at the same position. Making the editor non-editable is the workaround described on the [CodeMirror forum](https://discuss.codemirror.net/t/handling-ime-input-method-editor-correctly-in-vim-command-mode/8829).

It uses no network and reads or writes no files. It relies on Obsidian's built-in Vim adapter, which is not a public API.

## Limitations

- Tested only with the macOS Korean 2-Set input source. Japanese, Chinese, other layouts, Windows and Linux should work the same way but are untested.
- Letters are matched by QWERTY position.
- `f`, `t` and `r` cannot take a Korean character. Searching with `/한글` works.
- Typing Korean in replace mode (`R`) leaves a stray letter: `가` becomes `ㄱ가`.

## Development

```bash
npm ci
npm run dev    # rebuild on change
npm test
npm run lint
```

Pushing to `main` releases automatically. The commit messages since the last tag pick the version: `fix:` or `perf:` is a patch, `feat:` a minor, and `!` (as in `feat!:`) a major. Other types, such as `docs:`, do not release.

## 한국어

한글 입력 상태 그대로 Vim normal 모드를 쓰게 해 주는 플러그인입니다. `ㅐ`는 `o`, `ㅓ`는 `j`로 동작합니다. 한/영을 바꾸지 않으므로 `ㅐ`로 새 줄을 열고 바로 한글을 칠 수 있습니다.

1. Obsidian 커뮤니티 플러그인에서 **Vim IME**를 검색해 설치합니다. Obsidian 1.16.2 이상이 필요합니다.
2. 설정 → 편집기에서 **Vim 키 바인딩**을 켭니다.

macOS 두벌식에서만 테스트했습니다. `f`, `t`, `r` 뒤에는 한글을 지정할 수 없고, `R` 모드에서 `가`를 치면 `ㄱ가`로 찍힙니다.

## License

[MIT](LICENSE)
