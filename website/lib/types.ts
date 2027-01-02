export type Settings = {
  viewer?: string
  subagents?: string[]
  messaging: { default: string; aliases: Record<string, string> }
}
export type Experience = {
  index: number
  type: 'action' | 'observation' | 'thought'
  content: any
  metadata: {
    timestamp: string; function?: string; source?: string; from?: string; event?: string; to?: string; failed?: boolean; rejected?: boolean
    author?: string; message?: string; asset?: {name: string; path: string}; redacted?: boolean; interrupted?: boolean
  }
}
export type Line = {
  id: number
  kind: 'thought' | 'action' | 'sent' | 'received' | 'detail' | 'error'
  text: string
  createdAt: string
  author?: string
  recipient?: string
  asset?: string
  deliveries?: Record<string, 'saved' | 'delivered' | 'failed'>
}
