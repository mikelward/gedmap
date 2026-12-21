import { decodeAnsel } from './decodeAnsel'

/**
 * Decode a GEDCOM file's bytes. GEDCOM 7 is always UTF-8, but older desktop
 * programs export 5.5 files as UTF-16 ("UNICODE"), Windows-1252 ("ANSI"),
 * Mac Roman or ANSEL, 5.5's own encoding. Read as UTF-8, those lose accents
 * from names and places, or the whole file.
 */
export function decodeGedcom(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    // Before the CHAR line: some programs write UTF-8 and still declare ANSI,
    // and accented text in another encoding is almost never valid UTF-8.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    console.debug('GEDCOM file is not UTF-8; reading it as an older encoding')
  }
  const text = new TextDecoder('windows-1252').decode(bytes)
  const declared = /^\s*1\s+CHAR\s+(MACINTOSH|ANSEL)\s*$/im.exec(text.slice(0, 4096))?.[1].toUpperCase()
  if (declared === 'MACINTOSH') return new TextDecoder('macintosh').decode(bytes)
  return declared === 'ANSEL' ? decodeAnsel(bytes) : text
}
