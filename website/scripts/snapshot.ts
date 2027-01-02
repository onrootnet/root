import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pageSize, replay, settingsFor, viewer, type Snapshot } from '../lib/snapshot.ts'
import { agentAddress, project } from '../ui/stream.ts'
import type { Experience } from '../ui/types.ts'

const out = 'public/snapshot'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const agents: Snapshot['agents'] = {}

function pages(rows: unknown[]) {
  const files: string[] = []
  for (let i = 0; i < rows.length; i += pageSize) {
    const data = JSON.stringify(rows.slice(i, i + pageSize))
    const name = createHash('sha256').update(data).digest('hex').slice(0, 24) + '.json'
    writeFileSync(join(out, name), data)
    files.push(name)
  }
  return files
}

function visit(address: string): Experience[] {
  const directory = join('..', address)
  const data = readFileSync(join(directory, 'stream', 'lines.jsonl'), 'utf8')
  if (!data.endsWith('\n')) throw Error('incomplete stream record: ' + address)
  const rows = data.slice(0, -1).split('\n').map((line, index) => ({ index, ...JSON.parse(line) }))
  const agent = agents[address] = replay(rows)
  agent.pages = pages(rows)
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && agentAddress.test(entry.name)) visit(address + '/' + entry.name)
  }
  return rows
}

const rows = visit(viewer)
// Project once across page boundaries so receipts and historical edits match.
const history = pages(project(rows, viewer, settingsFor(agents)).lines)
writeFileSync('lib/manifest.json', JSON.stringify({ agents, history } satisfies Snapshot))
console.log(`${Object.keys(agents).length} agents, ${Object.values(agents).reduce((n, a) => n + a.length, 0)} experiences`)
