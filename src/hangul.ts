// Turns Hangul back into the keys that typed it on the standard (2-set) layout: 내ㄱㅅ -> sort.

const KEYS: Record<string, string> = {
	ㄱ: 'r', ㄲ: 'R', ㄳ: 'rt', ㄴ: 's', ㄵ: 'sw', ㄶ: 'sg', ㄷ: 'e', ㄸ: 'E', ㄹ: 'f', ㄺ: 'fr',
	ㄻ: 'fa', ㄼ: 'fq', ㄽ: 'ft', ㄾ: 'fx', ㄿ: 'fv', ㅀ: 'fg', ㅁ: 'a', ㅂ: 'q', ㅃ: 'Q', ㅄ: 'qt',
	ㅅ: 't', ㅆ: 'T', ㅇ: 'd', ㅈ: 'w', ㅉ: 'W', ㅊ: 'c', ㅋ: 'z', ㅌ: 'x', ㅍ: 'v', ㅎ: 'g',
	ㅏ: 'k', ㅐ: 'o', ㅑ: 'i', ㅒ: 'O', ㅓ: 'j', ㅔ: 'p', ㅕ: 'u', ㅖ: 'P', ㅗ: 'h', ㅘ: 'hk',
	ㅙ: 'ho', ㅚ: 'hl', ㅛ: 'y', ㅜ: 'n', ㅝ: 'nj', ㅞ: 'np', ㅟ: 'nl', ㅠ: 'b', ㅡ: 'm', ㅢ: 'ml',
	ㅣ: 'l',
};
const INITIAL = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOWEL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const FINAL = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';

function hangulToKeys(text: string): string {
	return text.replace(/[가-힣]|[ㄱ-ㅣ]/g, (char) => {
		const n = char.charCodeAt(0) - 0xac00;
		const jamo =
			n < 0
				? [char]
				: [INITIAL[Math.floor(n / 588)], VOWEL[Math.floor((n % 588) / 28)], FINAL[n % 28]];
		return jamo.map((j) => KEYS[j ?? ''] ?? '').join('');
	});
}

// Only the command name is converted, so that :s/한글/x/ keeps its arguments.
export function latinExCommand(text: string): string {
	return text.replace(
		/^([\s\d%.,$+'<>-]*)([ㄱ-ㅣ가-힣]+)/,
		(_, range: string, name: string) => range + hangulToKeys(name),
	);
}
