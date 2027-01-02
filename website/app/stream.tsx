'use client'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { History, type HistoryActions } from './history'
import { Reader } from './agent-page'
import { route, type AgentPage } from '../lib/browse'
import { agentAddress, lineAddress, shortAddress } from '../lib/stream'
import { settingsFor, viewer, type Snapshot } from '../lib/snapshot'
import { readPage, readSelection } from '../lib/read'
import type { Experience, Line } from '../lib/types'
import manifest from '../lib/manifest.json'

const snapshot = manifest as unknown as Snapshot
const settings = settingsFor(snapshot.agents)
const base = (process.env.NEXT_PUBLIC_R2_BASE_URL || 'https://pub-aa2eab2eaca0416baab4e3e5c6f9556c.r2.dev').replace(/\/+$/, '')
const actions: HistoryActions = {
  settings,
  assetURL: name => `${base}/${viewer}/stream/assets/${encodeURIComponent(name)}`,
  copy: (first, last) => { void navigator.clipboard.writeText(lineAddress(viewer, first, last)).catch(() => {}) },
  link: target => {
    const local = route(target)
    if (local?.resource && agentAddress.test(local.address)) window.open('/' + target, '_blank', 'noopener')
    else if (/^https?:\/\//i.test(target)) window.open(target, '_blank', 'noopener,noreferrer')
  }
}

function currentRoute() {
  try { return route(decodeURIComponent(location.pathname.slice(1))) }
  catch { return undefined }
}

export default function Stream() {
  const { address, resource } = currentRoute() ?? { address: '', resource: '' }
  const agent = snapshot.agents[address]
  const filtered = address === viewer && resource === 'stream'
  const segment = resource !== 'attention' && resource !== 'stream'
  const host = useRef<HTMLElement>(null)
  const [page, setPage] = useState<AgentPage>()
  const [lines, setLines] = useState<Line[]>()
  const [notice, setNotice] = useState('')

  useEffect(() => {
    document.title = shortAddress(address, viewer) + ' · stream'
    history.scrollRestoration = 'manual'
    const pointer = () => document.documentElement.setAttribute('data-pointer', '')
    window.addEventListener('pointermove', pointer, { once: true })
    return () => window.removeEventListener('pointermove', pointer)
  }, [address])

  useEffect(() => {
    if (!agent || !resource) return
    let alive = true, loading = false
    const box = host.current!
    const files = filtered ? snapshot.history : agent.pages
    let next = files.length - 1
    const report = (cause: unknown) => { if (alive) setNotice(cause instanceof Error ? cause.message : String(cause)) }
    async function earlier() {
      if (loading || next < 0 || box.scrollTop >= (filtered ? Math.max(120, box.clientHeight) : 80)) return
      loading = true
      try {
        const rows = await readPage(files[next])
        if (!alive) return
        const height = box.scrollHeight, top = box.scrollTop
        const first = next--
        flushSync(() => {
          if (filtered) setLines(old => [...rows as Line[], ...old!])
          else setPage(old => ({ first, rows: [...rows as Experience[], ...old!.rows] }))
        })
        box.scrollTop = top + box.scrollHeight - height
        loading = false
        if (box.scrollHeight <= box.clientHeight) void earlier()
      } catch (cause) { report(cause) }
    }
    async function open() {
      if (resource !== 'stream') {
        const selection = await readSelection(agent, resource)
        if (alive) setPage(selection)
        return
      }
      const first = next--
      const rows = files.length ? await readPage(files[first]) : []
      if (!alive) return
      flushSync(() => {
        if (filtered) setLines(rows as Line[])
        else setPage({ first, rows: rows as Experience[] })
      })
      box.addEventListener('scroll', earlier)
      void earlier()
    }
    void open().catch(report)
    return () => { alive = false; box.removeEventListener('scroll', earlier) }
  }, [agent, resource, filtered])

  const ready = !!(page || lines)
  useLayoutEffect(() => {
    if (!ready || segment) return
    const box = host.current!
    // Follow late font and media layout only until the reader takes control.
    const observer = new ResizeObserver(() => { box.scrollTop = box.scrollHeight })
    const release = () => observer.disconnect()
    const events = ['wheel', 'pointerdown', 'touchstart', 'keydown']
    for (const event of events) box.addEventListener(event, release, { capture: true, passive: true })
    observer.observe(box.firstElementChild!)
    box.scrollTop = box.scrollHeight
    return () => {
      release()
      for (const event of events) box.removeEventListener(event, release, true)
    }
  }, [ready, segment])

  if (!agent || !agentAddress.test(address)) return <main><div className="opening">unknown address</div></main>
  const parts = address.split('/')
  const breadcrumb = <nav className="address" aria-label="current address">{parts.map((name, i) =>
    <Fragment key={i}>
      {i > 0 && '/'}
      {!resource && i === parts.length - 1 ? name : <a href={'/' + parts.slice(0, i + 1).join('/')}>{name}</a>}
    </Fragment>
  )}{resource && '/' + resource}</nav>
  if (!resource) return <main>
    {breadcrumb}
    <div className="profile">
      {agent.type === 'artificial' && <a href={'/' + address + '/attention'}>attention</a>}
      <a href={'/' + address + '/stream'}>stream</a>
    </div>
  </main>
  return <main>
    {breadcrumb}
    <section ref={host} className={filtered ? 'canvas' : 'canvas reader history' + (segment ? ' segment' : '')} aria-label={filtered ? undefined : resource}>
      {lines && <History rows={lines} actions={actions}/>}
      {page && <Reader address={address} resource={resource} page={page} settings={settings} link={actions.link}/>}
    </section>
    {!ready && <div className="opening">{notice || 'opening stream…'}</div>}
    {ready && notice && <div className="notice" role="status">{notice}</div>}
  </main>
}
