// Contract between the panel and the worker.
export type Period = '5h' | 'week' | 'month' | 'session'

export interface UsageWindow {
  /** Model group the limit applies to, e.g. `Gemini`; null for the whole account. */
  scope: string | null
  period: Period | null
  percent: number
  resetsAt: number | null
}

export interface AgentUsage {
  id: string
  name: string
  plan: string | null
  state: 'ok' | 'signed-out' | 'error'
  error: string | null
  windows: UsageWindow[]
  balances: { currency: string; total: number }[]
}

export interface Snapshot {
  agents: AgentUsage[]
  /** Last successful update in ms, null until one succeeds. */
  fetchedAt: number | null
  /** Error of the last update; `agents` then still holds the old values. */
  error: string | null
}

/** Load of this computer; histories in percent, newest last. */
export interface Machine {
  cpu: number[]
  memory: number[]
  cores: number
  memoryUsed: number
  memoryTotal: number
}

declare module 'orca' {
  interface PluginRequests {
    'usage.get': { output: Snapshot }
    'usage.refresh': { output: Snapshot }
    'machine.get': { output: Machine | null }
  }
  interface PluginPanelEvents {
    'usage.changed': Snapshot
    'machine.changed': Machine
  }
}
