export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Snapshot = {
  limits: Limit[]
  contextPercent?: number
  contextTokens?: number
  usd?: number
}

declare module 'claude-code' {
  interface PluginState {
    'token-meter': { snap: Snapshot | null; now: number }
  }
}
