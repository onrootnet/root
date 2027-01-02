import assert from 'node:assert/strict'
import test from 'node:test'
import { route } from '../ui/browse.ts'
import { indices, replay, selectionFor, settingsFor, viewer } from '../lib/snapshot.ts'
import { project } from '../ui/stream.ts'
import type { Experience } from '../ui/types.ts'

function row(index: number, type: Experience['type'], content: unknown, metadata: Partial<Experience['metadata']> = {}): Experience {
  return { index, type, content, metadata: { timestamp: '2027-01-01T00:00:00Z', ...metadata } }
}

const agent = replay([
  row(0, 'observation', { type: 'artificial' }),
  row(1, 'action', { function: 'point', args: { name: 'first', index: 0 } }),
  row(2, 'action', { function: 'updatePointer', args: { name: 'notes', selection: ['first', [1, 2], 1] } }),
  row(3, 'action', { function: 'updateAttention', args: ['notes', [4, null]] }),
  row(4, 'action', { function: 'updatePointer', args: { name: 'first', selection: [2] } }),
  row(5, 'action', { function: 'updatePointer', args: { name: 'first', selection: null } }, { rejected: true }),
  row(6, 'action', { function: 'updateAttention', args: [[0, null]] }, { failed: true })
])

function select(resource: string) {
  const path = viewer + '/@π/' + resource
  assert.deepEqual(route(path), { address: viewer + '/@π', resource })
  return indices(agent, selectionFor(agent, resource), resource.startsWith('stream['))
}

test('attention and pointer pages keep nested names; stream selections expand current definitions', () => {
  assert.deepEqual(select('attention'), ['notes', 4, 5, 6])
  assert.deepEqual(select('pointers/notes'), ['first', 1, 2, 1])
  assert.deepEqual(select('stream[3, notes,0-1,first]'), [3, 2, 1, 2, 1, 0, 1, 2])
  assert.deepEqual(select('stream[notes,notes]'), [2, 1, 2, 1, 2, 1, 2, 1])
})

test('relative selectors resolve against the snapshot boundary', () => {
  assert.deepEqual(select('stream[-1]'), [6])
  assert.deepEqual(select('stream[-2:]'), [5, 6])
  assert.deepEqual(select('stream[-20:]'), [0, 1, 2, 3, 4, 5, 6])
  assert.throws(() => select('stream[-8]'), /invalid stream index/)
  assert.equal(route(viewer + '/stream[-1,0]'), undefined)
})

test('unknown pointers and invalid ranges do not produce partial selections', () => {
  assert.throws(() => select('stream[0,missing]'), /unknown pointer/)
  assert.throws(() => select('pointers/constructor'), /unknown pointer/)
  assert.throws(() => select('stream[2-1]'), /invalid stream range/)
  assert.throws(() => select('stream[7]'), /invalid stream range/)
})

test('old point records and pointer deletion replay without executing other actions', () => {
  const snapshot = replay([
    row(0, 'observation', { type: 'artificial' }),
    row(1, 'action', { function: 'point', args: { name: 'a', index: 0 } }),
    row(2, 'action', { function: 'point', args: { name: 'b', index: 1 } }),
    row(3, 'action', { function: 'updatePointer', args: { name: 'a', selection: null } }),
    row(4, 'action', { function: 'call', args: {} })
  ])
  assert.deepEqual(Object.keys(snapshot.pointers), ['b'])
  assert.deepEqual(snapshot.pointers.b, [1])
  assert.deepEqual(snapshot.attention, [[0, null]])
})

test('filtered history keeps standalone assets, messages and receipts, not browsing records', () => {
  const to = viewer + '/@π'
  const message = '@π hello'
  const { lines } = project([
    row(0, 'observation', { type: 'natural' }),
    row(1, 'thought', message),
    row(2, 'action', { function: 'message', args: { to, message } }),
    row(3, 'action', { function: 'look', args: { target: to } }),
    row(4, 'observation', 'delivered', { function: 'message', source: viewer + '/stream[2]' }),
    row(5, 'thought', '![photo](assets/beach%20%23%CF%80.png)'),
    row(6, 'thought', '![not local](assets/..%2Foutside.png)'),
    row(7, 'observation', 'hello', { function: 'message', from: to }),
    row(8, 'observation', {}, { function: 'look' })
  ], viewer, settingsFor({ [to]: agent }))
  assert.deepEqual(lines.map(line => line.id), [1, 2, 5, 6, 7])
  assert.equal(lines[0].deliveries?.[to], 'delivered')
  assert.equal(lines[1].deliveries?.[to], 'delivered')
  assert.equal(lines[2].asset, 'beach #π.png')
  assert.equal(lines[3].asset, undefined)
  assert.equal(lines[4].author, to)
})
