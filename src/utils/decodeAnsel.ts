/** ANSEL's own letters and symbols (ANSI Z39.47, with GEDCOM 5.5's additions). */
const LETTERS = new Map<number, string>([
  [0xa1, 'Ł'],
  [0xa2, 'Ø'],
  [0xa3, 'Đ'],
  [0xa4, 'Þ'],
  [0xa5, 'Æ'],
  [0xa6, 'Œ'],
  [0xa7, '\u02b9'], // soft sign
  [0xa8, '·'],
  [0xa9, '♭'],
  [0xaa, '®'],
  [0xab, '±'],
  [0xac, 'Ơ'],
  [0xad, 'Ư'],
  [0xae, '\u02bc'], // alif
  [0xb0, '\u02bb'], // ayn
  [0xb1, 'ł'],
  [0xb2, 'ø'],
  [0xb3, 'đ'],
  [0xb4, 'þ'],
  [0xb5, 'æ'],
  [0xb6, 'œ'],
  [0xb7, '\u02ba'], // hard sign
  [0xb8, 'ı'],
  [0xb9, '£'],
  [0xba, 'ð'],
  [0xbc, 'ơ'],
  [0xbd, 'ư'],
  [0xbe, '□'],
  [0xbf, '■'],
  [0xc0, '°'],
  [0xc1, 'ℓ'],
  [0xc2, '℗'],
  [0xc3, '©'],
  [0xc4, '♯'],
  [0xc5, '¿'],
  [0xc6, '¡'],
  [0xc7, 'ß'],
  [0xc8, '€'],
  [0xcd, 'e'], // midline e
  [0xce, 'o'], // midline o
  [0xcf, 'ß'],
])

/** Accents, which ANSEL writes before the letter they go on. */
const ACCENTS = new Map<number, string>([
  [0xe0, '\u0309'], // hook above
  [0xe1, '\u0300'], // grave
  [0xe2, '\u0301'], // acute
  [0xe3, '\u0302'], // circumflex
  [0xe4, '\u0303'], // tilde
  [0xe5, '\u0304'], // macron
  [0xe6, '\u0306'], // breve
  [0xe7, '\u0307'], // dot above
  [0xe8, '\u0308'], // umlaut
  [0xe9, '\u030c'], // caron
  [0xea, '\u030a'], // ring above
  [0xeb, '\ufe20'], // ligature, left half
  [0xec, '\ufe21'], // ligature, right half
  [0xed, '\u0315'], // comma above right
  [0xee, '\u030b'], // double acute
  [0xef, '\u0310'], // candrabindu
  [0xf0, '\u0327'], // cedilla
  [0xf1, '\u0328'], // ogonek
  [0xf2, '\u0323'], // dot below
  [0xf3, '\u0324'], // two dots below
  [0xf4, '\u0325'], // ring below
  [0xf5, '\u0333'], // double underline
  [0xf6, '\u0332'], // underline
  [0xf7, '\u0326'], // comma below
  [0xf8, '\u031c'], // left half ring below
  [0xf9, '\u032e'], // breve below
  [0xfa, '\ufe22'], // double tilde, left half
  [0xfb, '\ufe23'], // double tilde, right half
  [0xfc, '\u0338'], // slash through
  [0xfe, '\u0313'], // comma above
])

/** Decode ANSEL. A byte it doesn't define reads as U+FFFD, as TextDecoder does. */
export function decodeAnsel(bytes: Uint8Array): string {
  const out: string[] = []
  let accents = ''
  for (const byte of bytes) {
    const accent = ACCENTS.get(byte)
    if (accent) {
      accents += accent
      continue
    }
    const char = byte < 0x80 ? String.fromCharCode(byte) : (LETTERS.get(byte) ?? '\ufffd')
    if (byte < 0x20) {
      // A line can end between an accent and its letter: keep the accent on
      // its own line.
      out.push(accents, char)
    } else {
      out.push(char, accents)
    }
    accents = ''
  }
  out.push(accents)
  return out.join('').normalize('NFC')
}
