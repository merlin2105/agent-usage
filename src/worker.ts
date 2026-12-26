import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { OrcaWorkerApi } from 'orca/worker'
import { cpuPercent, parseCpu, parseMemory, type CpuTimes } from './machine'
import type { Machine, Snapshot } from './protocol'
import { level, parseUsage, tightest } from './usage'

const run = promisify(execFile)
const POLL_MS = 60_000
const SAMPLE_MS = 2_000
/** Zwei Minuten Verlauf. */
const SAMPLES = 60

// Nicht einfach `orca`: das fehlt im PATH des Workers oder ist der GNOME-Screenreader.
const ORCA =
  process.env.ORCA_CLI_COMMAND || join(homedir(), '.config/orca/linux-orca-cli-shim/orca-ide')

const TONES = { ok: 'neutral', warn: 'warning', hot: 'danger' } as const

let timers: ReturnType<typeof setInterval>[] = []

export default function activate(orca: OrcaWorkerApi): void {
  let snapshot: Snapshot = { agents: [], fetchedAt: null, error: null }
  let pending: Promise<Snapshot> | null = null

  async function load(): Promise<Snapshot> {
    try {
      const { stdout } = await run(ORCA, ['account', 'list', '--json'], {
        timeout: 20_000,
        maxBuffer: 8 * 1024 * 1024
      })
      snapshot = { agents: parseUsage(JSON.parse(stdout)), fetchedAt: Date.now(), error: null }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      orca.log(`Abfrage fehlgeschlagen: ${message}`)
      snapshot = { ...snapshot, error: message.slice(0, 300) }
    }
    orca.panels.post('usage.changed', snapshot)
    await showInStatusBar()
    return snapshot
  }

  /** Gleichzeitige Anfragen teilen sich einen Aufruf. */
  function refresh(): Promise<Snapshot> {
    pending ??= load().finally(() => {
      pending = null
    })
    return pending
  }

  async function showInStatusBar(): Promise<void> {
    const top = tightest(snapshot.agents)
    const lines = snapshot.agents.flatMap((a) =>
      a.windows.map((w) => `${a.name} ${w.label} ${Math.round(w.percent)} %`)
    )
    try {
      await orca.host.call('statusBar.update', {
        id: 'summary',
        text: top
          ? `${top.agent.name} ${top.window.label} ${Math.round(top.window.percent)} %`.slice(0, 64)
          : 'Nutzung',
        tone: snapshot.error ? 'warning' : TONES[level(top?.window.percent ?? 0)],
        tooltip: (snapshot.error ? 'Letzte Abfrage fehlgeschlagen' : lines.join(' · ')).slice(0, 256)
      })
    } catch (error) {
      orca.log(`Statusleiste: ${String(error)}`)
    }
  }

  let machine: Machine | null = null
  let lastCpu: CpuTimes | null = null
  let sampleFailed = false

  async function sample(): Promise<void> {
    try {
      const [stat, meminfo] = await Promise.all([
        readFile('/proc/stat', 'utf8'),
        readFile('/proc/meminfo', 'utf8')
      ])
      const cpu = parseCpu(stat)
      const memory = parseMemory(meminfo)
      if (lastCpu) {
        const add = (history: number[] | undefined, value: number) =>
          [...(history ?? []), Math.round(value * 10) / 10].slice(-SAMPLES)
        machine = {
          cpu: add(machine?.cpu, cpuPercent(lastCpu, cpu)),
          memory: add(machine?.memory, (memory.used / memory.total) * 100),
          cores: cpu.cores,
          memoryUsed: memory.used,
          memoryTotal: memory.total
        }
        orca.panels.post('machine.changed', machine)
      }
      lastCpu = cpu
      sampleFailed = false
    } catch (error) {
      if (!sampleFailed) orca.log(`Messung fehlgeschlagen: ${String(error)}`)
      sampleFailed = true
    }
  }

  orca.panels.handle('machine.get', async () => machine)
  orca.panels.handle('usage.get', async () => (snapshot.fetchedAt ? snapshot : refresh()))
  orca.panels.handle('usage.refresh', refresh)
  orca.commands.register('agentNutzung.open', async () => {
    await run(ORCA, ['plugin', 'open', 'local.agent-nutzung', '--panel', 'usage', '--json'], {
      timeout: 20_000
    })
  })

  void refresh()
  void sample()
  timers = [setInterval(() => void refresh(), POLL_MS), setInterval(() => void sample(), SAMPLE_MS)]
}

export function deactivate(): void {
  timers.forEach(clearInterval)
}
