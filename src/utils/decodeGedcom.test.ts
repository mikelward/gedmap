import { describe, it, expect } from 'vitest'
import { decodeGedcom } from './decodeGedcom'
import { parseGedcomFile } from './parseGedcom'

const gedcom = (char: string) =>
  `0 HEAD\n1 CHAR ${char}\n0 @I1@ INDI\n1 NAME Zoé /Exämple/\n1 BIRT\n2 PLAC Besançon, France\n0 TRLR\n`

/** One byte per character: these fixtures stay inside Latin-1. */
const latin1 = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))

function utf16(text: string, littleEndian: boolean) {
  const bytes = new Uint8Array(2 + text.length * 2)
  const view = new DataView(bytes.buffer)
  view.setUint16(0, 0xfeff, littleEndian)
  for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i), littleEndian)
  return bytes
}

describe('decodeGedcom', () => {
  it.each([
    ['UTF-8', new TextEncoder().encode(gedcom('UTF-8'))],
    ['UTF-8 with a byte-order mark', new TextEncoder().encode('\ufeff' + gedcom('UTF-8'))],
    ['ANSI (Windows-1252)', latin1(gedcom('ANSI'))],
    ['UNICODE (UTF-16, little-endian)', utf16(gedcom('UNICODE'), true)],
    ['UNICODE (UTF-16, big-endian)', utf16(gedcom('UNICODE'), false)],
  ])('reads names and places in %s', (_name, bytes) => {
    const { allPeople, individuals } = parseGedcomFile(decodeGedcom(bytes))
    expect(allPeople).toHaveLength(1)
    const [person] = individuals.values()
    expect(person.name).toBe('Zoé Exämple')
    expect(person.birthPlace).toBe('Besançon, France')
  })

  it('reads MACINTOSH files', () => {
    const bytes = latin1('0 HEAD\n1 CHAR MACINTOSH\n0 @I1@ INDI\n1 NAME Zo\x8e /Example/\n')
    expect(decodeGedcom(bytes)).toContain('Zoé /Example/')
  })

  // Accents come before their letter: é is acute (E2) then e.
  const ansel = (lines: string) => latin1(`0 HEAD\r\n1 CHAR ANSEL\r\n0 @I1@ INDI\r\n${lines}\r\n0 TRLR\r\n`)

  it('reads names and places in ANSEL', () => {
    const { individuals } = parseGedcomFile(
      decodeGedcom(ansel('1 NAME Zo\xe2e /Ex\xe8ample/\r\n1 BIRT\r\n2 PLAC \xa1\xe2od\xe2z, Besan\xf0con'))
    )
    const [person] = individuals.values()
    expect(person.name).toBe('Zoé Exämple')
    expect(person.birthPlace).toBe('Łódź, Besançon')
  })

  it('reads two ANSEL accents on one letter', () => {
    expect(decodeGedcom(ansel('1 NAME Nguy\xe3\xe4en /Example/'))).toContain('Nguyễn /Example/')
  })

  it('reads the ANSEL slash accent', () => {
    expect(decodeGedcom(ansel('1 NAME J\xfcorn /Example/'))).toContain('Jo\u0338rn /Example/')
  })

  it('keeps every ANSEL line when an accent has no letter after it', () => {
    const { individuals } = parseGedcomFile(decodeGedcom(ansel('1 NAME Zoe /Example\xe2\r\n1 BIRT\r\n2 PLAC Anytown')))
    const [person] = individuals.values()
    expect(person.birthPlace).toBe('Anytown')
  })

  it('reads an ANSEL file that is really UTF-8 as UTF-8', () => {
    expect(decodeGedcom(new TextEncoder().encode(gedcom('ANSEL')))).toContain('Zoé /Exämple/')
  })
})
