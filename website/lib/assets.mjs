// Only a complete, local asset reference occupies a standalone line.
const media = new Map(Object.entries({
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  avif: 'image/avif', heic: 'image/heic', heif: 'image/heif', bmp: 'image/bmp', svg: 'image/svg+xml',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', aac: 'audio/aac'
}))

/** @param {string} name */
export function mediaType(name) {
  return media.get(name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? '')
}

/** @param {string} name */
export function validName(name) {
  return !!name && name !== '.' && name !== '..' && !/[\\/\x00-\x1f\x7f\u2028\u2029]/.test(name)
}

/** @param {string} text */
export function assetName(text) {
  const match = /^!?\[(?:\\[\[\]]|[^\[\]\\])*\]\(assets\/([^/]+)\)$/.exec(text)
  if (!match) return
  try {
    const name = decodeURIComponent(match[1])
    if (validName(name)) return name
  } catch { /* Leave malformed links as plain text. */ }
}
