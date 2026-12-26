import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import type { OrcaWorkerApi } from 'orca/worker'
import { cpuPercent, parseCpu, parseMemory, type CpuTimes } from './machine'
import type { AgentUsage, Machine, Period, Snapshot, UsageWindow } from './protocol'
import { level, parseUsage, tightest } from './usage'

const run = promisify(execFile)
const POLL_MS = 60_000
const SAMPLE_MS = 2_000
/** Two minutes of history. */
const SAMPLES = 60

const PLUGIN_ID = 'agent-usage'
const TONES = { ok: 'neutral', warn: 'warning', hot: 'danger' } as const
/** The worker does not know Orca's language, so the status bar uses short forms that need none. */
const SHORT: Record<Period, string> = { '5h': '5h', week: '7d', month: '30d', session: '' }

/** Never plain `orca`: a worker's PATH may lack it, or it may be the GNOME screen reader. */
function findOrca(): string {
  if (process.platform !== 'linux') throw new Error('Agent Usage supports Linux only so far')
  const candidates = [
    process.env.ORCA_CLI_COMMAND,
    // The worker runs from <resources>/runtime/<build>/orca-runtime.
    join(dirname(process.execPath), '../../bin/orca-ide'),
    join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'orca/linux-orca-cli-shim/orca-ide')
  ]
  const found = candidates.find((path) => path && existsSync(path))
  if (!found) throw new Error('Orca command line tool not found')
  return found
}

async function runOrca(...args: string[]): Promise<{ result?: unknown }> {
  const { stdout } = await run(findOrca(), [...args, '--json'], {
    timeout: 20_000,
    maxBuffer: 8 * 1024 * 1024
  })
  return JSON.parse(stdout)
}

/** `local.agent-usage` from a folder, `<owner>.agent-usage` when installed; Orca does not tell the worker. */
async function ownKey(): Promise<string> {
  const { result } = await runOrca('plugin', 'list')
  const { plugins } = result as { plugins: { pluginKey: string; status: string }[] }
  const own = plugins.find((p) => p.pluginKey.endsWith(`.${PLUGIN_ID}`) && p.status === 'running')
  if (!own) throw new Error('Agent Usage is not running in Orca')
  return own.pluginKey
}

const shortName = (agent: AgentUsage, { scope, period, percent }: UsageWindow) =>
  [agent.name, scope, period && SHORT[period], `${Math.round(percent)}%`].filter(Boolean).join(' ')

let timers: ReturnType<typeof setInterval>[] = []

export default function activate(orca: OrcaWorkerApi): void {
  let snapshot: Snapshot = { agents: [], fetchedAt: null, error: null }
  let pending: Promise<Snapshot> | null = null

  async function load(): Promise<Snapshot> {
    try {
      snapshot = { agents: parseUsage(await runOrca('account', 'list')), fetchedAt: Date.now(), error: null }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      orca.log(`Update failed: ${message}`)
      snapshot = { ...snapshot, error: message.slice(0, 300) }
    }
    orca.panels.post('usage.changed', snapshot)
    await showInStatusBar()
    return snapshot
  }

  /** Requests at the same time share one call. */
  function refresh(): Promise<Snapshot> {
    pending ??= load().finally(() => {
      pending = null
    })
    return pending
  }

  async function showInStatusBar(): Promise<void> {
    const top = tightest(snapshot.agents)
    const lines = snapshot.agents.flatMap((a) => a.windows.map((w) => shortName(a, w)))
    try {
      await orca.host.call('statusBar.update', {
        id: 'summary',
        text: top ? shortName(top.agent, top.window).slice(0, 64) : 'Agent Usage',
        tone: snapshot.error ? 'warning' : TONES[level(top?.window.percent ?? 0)],
        tooltip: (snapshot.error ? `Update failed: ${snapshot.error}` : lines.join(' · ')).slice(0, 256)
      })
    } catch (error) {
      orca.log(`Status bar: ${String(error)}`)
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
      if (!sampleFailed) orca.log(`Sampling failed: ${String(error)}`)
      sampleFailed = true
    }
  }

  orca.panels.handle('machine.get', async () => machine)
  orca.panels.handle('usage.get', async () => (snapshot.fetchedAt ? snapshot : refresh()))
  orca.panels.handle('usage.refresh', refresh)
  orca.commands.register('agentUsage.open', async () => {
    await runOrca('plugin', 'open', await ownKey(), '--panel', 'usage')
  })

  void refresh()
  void sample()
  timers = [setInterval(() => void refresh(), POLL_MS), setInterval(() => void sample(), SAMPLE_MS)]
}

export function deactivate(): void {
  timers.forEach(clearInterval)
}
