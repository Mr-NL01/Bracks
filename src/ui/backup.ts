import { isNewer, readSave, type Save } from './save'

/**
 * All progress as one line of text (SPEC §11): `BRACKS1.` + the save, packed + `.`
 * The dot at the end shows that nothing is missing. Browsers that can't pack use `BRACKS0.`.
 */
const CODE = /BRACKS([01])\.([\w-]+)(\.?)/

export interface Backup {
  /** When it was made. */
  at: Date
  save: Save
}

/** Says in plain words why a code can't be used. */
export class BackupError extends Error {}

async function through(bytes: Uint8Array<ArrayBuffer>, { readable, writable }: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const writer = writable.getWriter()
  const reader = (readable as ReadableStream<Uint8Array>).getReader()
  const parts: number[][] = []
  const read = async () => {
    for (let part = await reader.read(); !part.done; part = await reader.read()) parts.push([...part.value])
  }
  await Promise.all([writer.write(bytes), writer.close(), read()])
  return new Uint8Array(parts.flat())
}

function toText(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

const toBytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0))

export async function makeBackup(save: Save, at = new Date()): Promise<string> {
  // The endless level that was made in advance can be made again.
  const content = { at: at.toISOString(), save: { ...save, endless: { ...save.endless, next: null } } }
  const bytes = new TextEncoder().encode(JSON.stringify(content))
  if (typeof CompressionStream === 'undefined') return `BRACKS0.${toText(bytes)}.`
  return `BRACKS1.${toText(await through(bytes, new CompressionStream('deflate')))}.`
}

/** Reads a code, also with other text around it or cut into lines by a messaging app. */
export async function readBackup(text: string): Promise<Backup> {
  const [, packed, data, end] = CODE.exec(text.replace(/\s/g, '')) ?? []
  if (!data) throw new BackupError('This is not a Bracks code. It starts with BRACKS and ends with a dot.')
  if (!end) throw new BackupError('The end of the code is missing. Copy it again, up to and including the last dot.')
  let content: { at?: unknown; save?: unknown }
  try {
    const bytes = toBytes(data)
    content = JSON.parse(new TextDecoder().decode(packed === '1' ? await through(bytes, new DecompressionStream('deflate')) : bytes)) as typeof content
  } catch {
    throw new BackupError('This code is damaged. Copy it again from where you kept it.')
  }
  if (isNewer(content.save)) throw new BackupError('This code is from a newer version of Bracks. Update the game first.')
  const save = readSave(content.save)
  if (!save) throw new BackupError('There is no progress in this code.')
  return { at: new Date(String(content.at)), save }
}
