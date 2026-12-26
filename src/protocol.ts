// Vertrag zwischen Panel und Worker.
export interface UsageWindow {
  label: string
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
  /** Letzte erfolgreiche Abfrage in ms, null solange keine geklappt hat. */
  fetchedAt: number | null
  /** Fehler der letzten Abfrage; `agents` enthält dann noch die alten Werte. */
  error: string | null
}

/** Auslastung dieses Rechners; Verläufe in Prozent, neuester Wert zuletzt. */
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
