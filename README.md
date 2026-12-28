# Vim Korean

한글 입력 상태 그대로 Obsidian Vim normal 모드를 쓰게 해 주는 플러그인입니다. `ㅐ`는 `o`, `ㅓ`는 `j`로 동작합니다.

한/영을 자동으로 바꾸지 않습니다. `ㅐ`로 새 줄을 열면 바로 한글을 이어서 칠 수 있습니다.

## 설치

### BRAT

1. Obsidian에서 [BRAT](https://github.com/TfTHacker/obsidian42-brat)를 설치합니다.
2. BRAT 설정의 **Add beta plugin**에 `baleen37/obsidian-vim-korean`을 넣습니다.

### 직접 설치

1. [최신 릴리즈](https://github.com/baleen37/obsidian-vim-korean/releases/latest)에서 `main.js`와 `manifest.json`을 받습니다.
2. vault의 `.obsidian/plugins/vim-korean/`에 넣습니다.
3. 설정 → Community plugins에서 **Vim Korean**을 켭니다.

설정 → Editor → **Vim key bindings**가 켜져 있어야 합니다. 플러그인 자체 설정은 없습니다.

## 동작 원리

입력기는 편집 가능한 요소에서만 글자를 조합합니다. 그래서 insert 모드가 아닐 때는 에디터를 편집 불가로 바꿔 조합을 막고, 눌린 한글 키를 같은 자리의 영문 키로 바꿔 Vim에 넘깁니다.

편집을 막는 방법은 [CodeMirror 포럼 글](https://discuss.codemirror.net/t/handling-ime-input-method-editor-correctly-in-vim-command-mode/8829)에 나온 우회법과 같습니다.

## 알려진 한계

- macOS 기본 두벌식에서만 테스트했습니다(Obsidian 1.16.2). Windows와 Linux는 확인하지 않았습니다.
- 두벌식 등 QWERTY 자리를 쓰는 자판 기준입니다.
- `f`, `t`, `r` 뒤에 한글 글자를 지정할 수 없습니다. `/한글` 검색은 됩니다.
- `R`(덮어쓰기) 모드에서 한글을 치면 조합 중인 자모가 남습니다. `가` → `ㄱ가`

## License

MIT
