// Grading of typed («أكمل») answers. Pure, no imports: unit-tested by scripts/answerMatch.test.mjs.

// The same word written in different ways gives the same text: diacritics, tatweel, hamza on alef, ة/ه, ى/ي,
// Arabic/Persian digits, punctuation, letter case, extra spaces and a space after the conjunction و don't count. Any other spelling difference does.
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\p{P}\p{S}\s]+/gu, ' ')
    .trim()
    .toLowerCase()
    // «و أشهد» = «وأشهد»
    .replace(/(^| )و (?=\S)/g, '$1و')
}

export function isAccepted(answer: string, accepted: string[]): boolean {
  const typed = normalizeAnswer(answer)
  return typed !== '' && accepted.some((item) => normalizeAnswer(item) === typed)
}
