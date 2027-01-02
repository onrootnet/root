import type { AgentPage } from '../ui/browse'
import type { Experience, Line } from '../ui/types'
import { indices, pageSize, selectionFor, type Agent } from './snapshot'

export async function readPage<T extends Experience | Line>(name: string): Promise<T[]> {
  const response = await fetch('/snapshot/' + name)
  if (!response.ok) throw Error('could not open stream')
  return response.json()
}

export async function readSelection(agent: Agent, resource: string): Promise<AgentPage> {
  const order = indices(agent, selectionFor(agent, resource), resource.startsWith('stream['))
  const pages = new Map<number, Experience[]>()
  const needed = new Set(order.filter(i => typeof i === 'number').map(i => Math.floor(i / pageSize)))
  await Promise.all(Array.from(needed, async n => {
    pages.set(n, await readPage<Experience>(agent.pages[n]))
  }))
  return { rows: order.map(i => typeof i === 'string' ? i : pages.get(Math.floor(i / pageSize))![i % pageSize]) }
}
