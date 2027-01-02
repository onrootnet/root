import { Fragment, memo } from 'react'
import type { AgentPage } from '../lib/browse'
import { lineClock } from '../lib/line-clock'
import { describe, lineAddress, parseReference, project } from '../lib/stream'
import type { Experience, Settings } from '../lib/types'
import { followLink, MessageBubble } from './history'

type ReaderContext = { address: string; settings: Settings; link: (target: string) => void }

function actionArgs({ function: fn, args }: Experience['content']) {
  if (fn === 'react') return ''
  if (fn === 'listen') return args.event
  return describe(args).slice(0, 1024)
}

function observation({ metadata, content }: Experience, address: string) {
  const source = metadata.event ?? metadata.source
  const ref = parseReference(source ?? '')
  const origin = ref?.address === address ? `[${ref.first}]` : source
  const timer = metadata.function === 'emit' && source === `@time/events/${content?.timestamp}`
  const result = metadata.redacted ? '[redacted]' : timer ? '' : describe(content).slice(0, 1024)
  return [metadata.function, origin, result].filter(Boolean).join(' ')
}

const Entry = memo(function Entry({ row, address, expanded, settings, link }: ReaderContext & {
  row: Experience; expanded: boolean
}) {
  const { index, type, metadata, content } = row
  const error = metadata.failed || metadata.rejected
  const fn = type === 'action' ? content?.function : metadata.function
  const { time } = lineClock({ createdAt: metadata.timestamp })
  const text = metadata.redacted ? '[redacted]' : content
  const target = lineAddress(address, index)
  // Project only this message: a selection may omit or repeat its receipt.
  const message = !expanded && !error && !metadata.redacted && fn === 'message'
    ? project([row], address, settings)[0] : undefined
  if (message) message.deliveries = undefined
  return <div data-line={index} className={'entry ' + type + (error ? ' error' : message ? ' message' : '')}>
    {message ? <a className="index" href={'/' + target} target="_blank" rel="noopener">[{index}]</a>
      : <span className="index">[{index}]</span>}
    <time dateTime={metadata.timestamp}>{time}</time>
    {expanded ? <pre className="action-json">{JSON.stringify({ type, content: text, metadata }, null, 2)}</pre>
      : type === 'thought' ? <div className="text-line">{text}</div>
      : message ? <div onClick={event => {
          if (!followLink(event, link) && window.getSelection()?.isCollapsed) link(target)
        }}>
          <MessageBubble row={message} settings={settings}/>
        </div>
      : <a className="compact" href={'/' + target} target="_blank" rel="noopener">
          {type === 'action'
            ? <><span>{fn || type}(</span>{metadata.redacted ? text : actionArgs(content)}<span>)</span></>
            : <><span>observed:</span> {observation(row, address)}</>}
        </a>}
  </div>
})

export function Reader({ address, resource, page, settings, link }: ReaderContext & {
  resource: string; page: AgentPage
}) {
  const segment = resource !== 'attention' && resource !== 'stream'
  const expanded = /^stream\[-?\d+\]$/.test(resource)
  return <div className="history-lines">
      {page.rows.map((row, i) => {
        if (typeof row === 'string') return <a key={i} className="pointer" href={'/' + address + '/pointers/' + row}
          target="_blank" rel="noopener">{row}</a>
        const prior = page.rows[i - 1]
        const gap = segment && prior && typeof prior !== 'string' && prior.index + 1 !== row.index
        return <Fragment key={page.first === undefined ? i : row.index}>
          {gap && <div className="gap">...</div>}
          <Entry settings={settings} link={link} row={row} address={address} expanded={expanded}/>
        </Fragment>
      })}
      {segment && <a className="full-stream" href={'/' + address + '/stream'}>view {address}’s {address === settings.viewer ? 'stream' : 'full stream'}</a>}
    </div>
}
