import { segmentPattern } from './browse.ts'
import type { Experience, Line, Settings } from './types'
import { assetName } from './assets.mjs'

export const address = /@[\p{L}\p{N}_-]+(?:\/@[\p{L}\p{N}_-]+)*/u
export const agentAddress = new RegExp('^' + address.source + '$', 'u')
export const streamPattern = address.source + '/' + segmentPattern
const reference = new RegExp('^(' + address.source + ')' + String.raw`/stream\[(\d+)(?:-(\d+))?\]$`, 'u')

export function parseReference(text: string) {
  const match = reference.exec(text)
  if (!match) return
  const first = Number(match[2]), last = Number(match[3] ?? first)
  if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && first <= last) return { address: match[1], first, last }
}

export function lineAddress(owner: string, first: number, last = first) {
  return owner + '/stream[' + first + (last === first ? '' : '-' + last) + ']'
}

// Leave powers, escaped carets and already expanded references alone.
const shortcutStart = String.raw`(?<![^\s([{\x22'])`
export const expandedPattern = shortcutStart + String.raw`(\^\d*) \((` + streamPattern + ')\\)'

// Only standalone agent addresses are tags. Consume links as a whole so a
// nested address, a URL query or a stream reference never shares a thought.
const tagStart = String.raw`(?<![\p{L}\p{N}\p{M}_@/\\])`
const tagPattern = new RegExp(/https?:\/\/[^\s<>"\x60]+/.source + '|' +
  tagStart + '(' + address.source + String.raw`|@(?=[ \u00a0]))(?![\p{L}\p{N}\p{M}_@/\-]|\.[\p{L}\p{N}])`, 'giu')

// Short forms are relative to the signed-in agent, never the page being read.
export function shortAddress(target: string, viewer?: string) {
  return viewer && target.startsWith(viewer + '/@') ? target.slice(viewer.length + 1) : target
}

function recipient(label: string, settings: Settings) {
  const { viewer, subagents, messaging } = settings
  if (label === '@') return messaging.default
  if (label === viewer || shortAddress(label, viewer) !== label) return label
  const [head, ...rest] = label.split('/')
  const alias = head.slice(1)
  if (Object.hasOwn(messaging.aliases, alias)) return [messaging.aliases[alias], ...rest].join('/')
  if (viewer && subagents?.includes(viewer + '/' + head)) return viewer + '/' + label
  return label
}

export function tags(text: string, settings: Settings) {
  const result = []
  for (const match of text.matchAll(tagPattern)) {
    const label = match[1]
    if (!label) continue
    const to = recipient(label, settings)
    result.push({ start: match.index, end: match.index + label.length, label, to })
  }
  return result
}

export const soft = (text: string) => text.replace(/\r\n?|\n|\u2029/g, '\u2028')
export const plain = (text: string) => text.replaceAll('\u2028', '\n')
export const describe = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value) ?? ''

// The writer hides bookkeeping; read-only pages use raw experiences instead.
export function project(entries: Experience[], owner: string, settings: Settings) {
  const lines: Line[] = []
  const sent = new Map<number, { action: Line; thought?: Line; to: string }>()
  // Historical edits changed the saved text but not the original delivery actions.
  const edited = new Set(entries.filter(e => e.type === 'action' && !e.metadata.redacted && !e.metadata.rejected &&
    e.content.function === 'editExperience').map(e => e.content.args.index))
  let thought: Line | undefined
  for (const { index: id, type, content, metadata: m } of entries) {
    const row = (kind: Line['kind'], text: string, author?: string): Line => ({
      id, kind, text: soft(text), createdAt: m.timestamp, author
    })
    if (type === 'action' && (content?.function === 'look' || content?.function === 'listen' || content?.function === 'unlisten')) continue
    if (m.redacted) {
      if (type === 'observation' && !m.failed && m.function !== 'message') continue
      if (type === 'thought') thought = undefined
      lines.push(row('detail', '[redacted]'))
      continue
    }
    if (type === 'thought') {
      thought = row('thought', content)
      const file = assetName(content)
      if (file) thought.asset = file
      lines.push(thought)
      continue
    }
    if (type === 'action') {
      const { function: fn, args } = content
      const action = fn === 'message' ? row('sent', args.message) : row('action',
        JSON.stringify(content, null, 2).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029'))
      lines.push(action)
      if (fn === 'message') {
        const { message, to } = args
        const matches = thought && !thought.asset && !thought.deliveries?.[to] &&
          (thought.text === soft(message) || edited.has(thought.id)) &&
          tags(message, settings).some(tag => tag.to === to)
        action.recipient = to
        const status = m.rejected ? 'failed' : 'saved'
        action.deliveries = { [to]: status }
        if (matches && thought) {
          thought.deliveries ??= {}
          thought.deliveries[to] = status
        }
        sent.set(id, { action, thought: matches ? thought : undefined, to })
      }
      continue
    }
    const ref = parseReference(m.source ?? '')
    const source = ref?.address === owner ? ref.first : undefined
    const receipt = m.function === 'message' && source !== undefined && !m.to && content === 'delivered'
    const message = sent.get(source ?? -1)
    if (message && (m.failed || receipt)) {
      const status = m.failed ? 'failed' : 'delivered'
      message.action.deliveries![message.to] = status
      if (message.thought) message.thought.deliveries![message.to] = status
    }
    if (m.failed) {
      const error = content?.error || describe(content)
      lines.push(row('error', message && !error.includes(message.to) ? message.to + ' — ' + error : error))
      continue
    }
    if (m.function === 'message' && !receipt) {
      // Imported messages may have only a local author name. The sender
      // recorded by the runtime always takes precedence over an alias.
      const name = m.author?.replace(/^@/, '')
      const aliases = settings.messaging.aliases
      const author = name && Object.hasOwn(aliases, name) ? aliases[name] : m.author
      lines.push(row('received', m.message ?? describe(content), m.from ?? ref?.address ?? author ?? m.source))
      continue
    }
  }
  return lines
}
