import type { Selection } from '../ui/browse.ts'
import type { Experience, Settings } from '../ui/types.ts'

export const viewer = '@koopuluri'
export const pageSize = 100
export type Agent = {
  type: 'natural' | 'artificial'
  length: number
  attention: Selection
  pointers: Record<string, Selection>
  pages: string[]
}
export type Snapshot = { agents: Record<string, Agent>; history: string[] }

export function settingsFor(agents: Record<string, Agent>): Settings {
  const pi = viewer + '/@π'
  return {
    viewer, subagents: Object.keys(agents).filter(a => a.startsWith(viewer + '/') && a.split('/').length === 2),
    messaging: { default: pi, aliases: { π: pi, memory: viewer + '/@memory' } }
  }
}

// Only replay the selection state from agent/src/stream.ts. Historical actions
// are records, never instructions to execute.
export function replay(rows: Experience[]): Agent {
  const type = rows[0]?.content?.type
  if (type !== 'natural' && type !== 'artificial') throw Error('invalid creation')
  const pointers: Agent['pointers'] = Object.create(null)
  let attention: Selection = [[0, null]]
  for (const { type, content, metadata } of rows) {
    if (type !== 'action' || metadata.rejected || metadata.failed) continue
    const { function: fn, args } = content
    if (fn === 'updateAttention') attention = args
    if (fn === 'updatePointer' || fn === 'point') {
      const selection = fn === 'point' ? (args.index === null ? null : [args.index]) : args.selection
      if (selection === null) delete pointers[args.name]
      else pointers[args.name] = selection
    }
  }
  return { type, length: rows.length, attention, pointers, pages: [] }
}

function pointer(agent: Agent, name: string) {
  if (!Object.hasOwn(agent.pointers, name)) throw Error('unknown pointer ' + name)
  return agent.pointers[name]
}

// route() has already checked the selector grammar. Only stream[...] expands
// names recursively; attention and pointer pages keep them as clickable rows.
export function selectionFor(agent: Agent, resource: string): Selection {
  if (resource === 'attention') {
    if (agent.type === 'natural') throw Error('attention is only available for artificial agents')
    return agent.attention
  }
  if (resource.startsWith('pointers/')) return pointer(agent, resource.slice(9))
  const selector = resource.slice(7, -1)
  const tail = /^-([1-9][0-9]*)(:?)$/.exec(selector)
  if (tail) {
    const count = Number(tail[1])
    if (!Number.isSafeInteger(count) || (!tail[2] && count > agent.length)) throw Error('invalid stream index')
    const first = Math.max(0, agent.length - count)
    return [tail[2] ? [first, null] : first]
  }
  return selector.split(/, */).map(item => {
    const absolute = /^([0-9]+)(?:-([0-9]+))?$/.exec(item)
    if (absolute) return [Number(absolute[1]), Number(absolute[2] ?? absolute[1])]
    pointer(agent, item)
    return item
  })
}

export function indices(agent: Agent, selection: Selection, expand: boolean) {
  const result: (number | string)[] = []
  const stack = [...selection].reverse()
  while (stack.length) {
    const item = stack.pop()!
    if (typeof item === 'string') {
      if (!expand) result.push(item)
      else if (Object.hasOwn(agent.pointers, item)) {
        const nested = agent.pointers[item]
        for (let i = nested.length - 1; i >= 0; i--) stack.push(nested[i])
      }
      continue
    }
    const [start, end] = typeof item === 'number' ? [item, item] : item
    const last = end ?? agent.length - 1
    if (start < 0 || last >= agent.length || start > (end ?? agent.length)) throw Error('invalid stream range')
    if (result.length + last - start + 1 > 500000) throw Error('selection too large')
    for (let i = start; i <= last; i++) result.push(i)
  }
  return result
}
