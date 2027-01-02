import type { Experience } from './types'

const pointer = String.raw`[\p{L}_][\p{L}\p{N}_-]*`
const item = String.raw`(?:\d+(?:-\d+)?|${pointer})`
export const segmentPattern = String.raw`stream\[(?:${item}(?:, *${item})*|-[1-9]\d*:?)\]`
export const resourcePattern = `(?:attention|stream|pointers/${pointer}|${segmentPattern})`
const resource = new RegExp(`^${resourcePattern}$`, 'u')

export function route(path: string) {
  const parts = path.split('/')
  const split = parts.findIndex(part => !part.startsWith('@'))
  const address = split < 0 ? path : parts.slice(0, split).join('/')
  const suffix = split < 0 ? '' : parts.slice(split).join('/')
  if (split >= 0 && !resource.test(suffix)) return
  return { address, resource: suffix }
}

export type Selection = (number | string | [number, number | null])[]
export type Row = Experience | string
export type AgentPage = { rows: Row[]; first?: number }
