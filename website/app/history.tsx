import { Fragment, memo, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { linkSpans, messageLink, receivedMessage, sameLine } from '../lib/chat-format'
import { codeBlock } from '../lib/action-json'
import { mediaType } from '../lib/assets.mjs'
import { lineClock } from '../lib/line-clock'
import { plain, shortAddress, tags } from '../lib/stream'
import type { Line, Settings } from '../lib/types'

export type HistoryActions = {
  settings: Settings
  assetURL(name: string): string
  copy(first: number, last: number): void
  link(target: string): void
}

function Asset({ name, actions }: { name: string; actions: HistoryActions }) {
  const url = actions.assetURL(name)
  const [failed, setFailed] = useState(false)
  if (url && !failed) {
    const props = { src: url, onError: () => setFailed(true) }
    switch (mediaType(name)?.split('/')[0]) {
      case 'image': return <img {...props} alt={name} draggable={false}/>
      case 'video': return <video {...props} controls preload="metadata"/>
      case 'audio': return <audio {...props} controls preload="metadata"/>
    }
  }
  return <a href={url} download={name} target="_blank" rel="noopener noreferrer">{name}{failed && ' (unavailable)'}</a>
}

function Message({ row, settings }: { row: Line; settings: Settings }) {
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    body.current!.replaceChildren(receivedMessage(row, settings))
  }, [row, settings])
  return <div className="block-frame"><div className="message-text" ref={body}/></div>
}

function Action({ text }: { text: string }) {
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    body.current!.replaceChildren(codeBlock(plain(text), true))
  }, [text])
  return <div ref={body}/>
}

function textLine(row: Line, settings: Settings) {
  const text = plain(row.text)
  const spans = [...tags(text, settings), ...linkSpans(text)].sort((a, b) => a.start - b.start)
  const parts = []
  const link = (href: string) => row.kind === 'sent' || !href.startsWith('/@') ? messageLink(href) : { href }
  const to = row.recipient
  if (to && !spans.some(span => 'to' in span && span.to === to)) {
    const receipt = row.deliveries?.[to]
    parts.push(<a key="to" className="recipient-tag" {...link('/' + to)} data-receipt={receipt}
      data-destination title={receipt ? to + ' · ' + receipt : to}>{shortAddress(to, settings.viewer)}</a>, ': ')
  }
  let end = 0
  for (const span of spans) {
    parts.push(text.slice(end, span.start))
    const label = shortAddress(span.label, settings.viewer)
    if ('to' in span) {
      const receipt = row.deliveries?.[span.to]
      parts.push(<a key={span.start} className="recipient-tag" {...link('/' + span.to)} data-receipt={receipt}
        data-destination={span.to === to || undefined} title={receipt ? span.to + ' · ' + receipt : span.to}>{label}</a>)
    } else {
      parts.push(<a key={span.start} className="line-link" {...link(span.href)}
        title={label !== span.href ? span.href : undefined}>{label}</a>)
    }
    end = span.end
  }
  parts.push(text.slice(end))
  return parts
}

export function MessageBubble({ row, settings, ...attrs }: { row: Line; settings: Settings }) {
  if (row.kind === 'sent') return <section {...attrs} className="line-block sent">
    <div className="outgoing">{textLine(row, settings)}</div>
  </section>
  return <section {...attrs} className="line-block bubble-block assistant">
    <Message row={row} settings={settings}/>
  </section>
}

export function followLink(event: MouseEvent, open: (target: string) => void) {
  const link = (event.target as Element).closest('a[href]')
  if (!link) return false
  if (link.matches('[target="_blank"]')) {
    if (!window.getSelection()?.isCollapsed) event.preventDefault()
  } else if (!link.matches('[href^="/@"], [download]')) {
    event.preventDefault()
    if (window.getSelection()?.isCollapsed) open(link.getAttribute('href')!)
  }
  return true
}

const Row = memo(function Row({ row, actions }: { row: Line; actions: HistoryActions }) {
  const attrs = { 'data-line': row.id, 'data-start-time': lineClock(row).time }
  if (row.asset) return <section {...attrs} className="line-block asset-block">
    <Asset name={row.asset} actions={actions}/>
  </section>
  if (row.kind === 'action') return <section {...attrs} className="line-block action-block">
    <Action text={row.text}/>
  </section>
  if (row.kind === 'sent' || row.kind === 'received') return <MessageBubble {...attrs} row={row} settings={actions.settings}/>
  return <div {...attrs} className={'line-block text-line ' + row.kind}>{textLine(row, actions.settings)}</div>
}, (a, b) => a.actions === b.actions && sameLine(a.row, b.row))

function select(first: Element, last: Element) {
  const range = document.createRange()
  range.setStart(first, 0)
  range.setEnd(last, last.childNodes.length)
  const selection = window.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

function historyKey(event: KeyboardEvent, actions: HistoryActions) {
  if (event.altKey || event.nativeEvent.isComposing) return
  if ((event.key === 'End' && (event.metaKey || event.ctrlKey)) || (event.metaKey && event.key === 'ArrowDown')) event.preventDefault()
  const mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  if (event.metaKey !== mac || event.ctrlKey === mac) return
  const key = event.key.toLowerCase()
  if (!(key === 'a' && !event.shiftKey || key === 'c' && event.shiftKey)) return
  event.preventDefault()
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  function row(node: Node) {
    const line = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('[data-line]')
    return line && event.currentTarget.contains(line) ? line : null
  }
  if (key === 'a') {
    const current = row(selection.focusNode!)
    if (current) select(current, current)
  } else {
    const range = selection.getRangeAt(0)
    const start = row(range.startContainer), end = row(range.endContainer)
    if (!start || !end) return
    // A selection ending at the start of a line excludes that line.
    const before = document.createRange()
    before.setStart(end, 0)
    before.setEnd(range.endContainer, range.endOffset)
    let last = end
    if (end !== start && !before.toString()) {
      while (last.previousElementSibling) {
        last = last.previousElementSibling as HTMLElement
        if (last.dataset.line) break
      }
    }
    actions.copy(Number(start.dataset.line), Number(last.dataset.line))
  }
}

export const History = memo(function History({ rows, actions }: {
  rows: Line[]; actions: HistoryActions
}) {
  let previous = ''
  return <div className="editor-host history" tabIndex={0} role="region" aria-label="stream"
    onKeyDown={e => historyKey(e, actions)}
    onClick={e => { followLink(e, actions.link) }}>
    <div className="history-lines">{rows.map(row => {
      const { day } = lineClock(row)
      const divider = day && day !== previous
      if (day) previous = day
      return <Fragment key={row.id}>
        {divider && <div className="stream-day">{day}</div>}
        <Row row={row} actions={actions}/>
      </Fragment>
    })}</div>
  </div>
})
