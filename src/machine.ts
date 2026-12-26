import type { Level } from './usage'

export interface CpuTimes {
  busy: number
  total: number
  cores: number
}

/** Liest /proc/stat; die Auslastung ergibt sich erst aus zwei Messungen. */
export function parseCpu(stat: string): CpuTimes {
  const lines = stat.split('\n')
  // user nice system idle iowait irq softirq steal; guest steckt schon in user.
  const times = lines[0].trim().split(/\s+/).slice(1, 9).map(Number)
  const total = times.reduce((sum, time) => sum + time, 0)
  return { busy: total - times[3] - times[4], total, cores: lines.filter((l) => /^cpu\d/.test(l)).length }
}

export function cpuPercent(before: CpuTimes, now: CpuTimes): number {
  const total = now.total - before.total
  return total > 0 ? Math.min(100, Math.max(0, ((now.busy - before.busy) / total) * 100)) : 0
}

/** Liest /proc/meminfo (kB) und liefert Bytes. */
export function parseMemory(meminfo: string): { used: number; total: number } {
  const bytes = (key: string) => Number(new RegExp(`^${key}:\\s+(\\d+)`, 'm').exec(meminfo)?.[1]) * 1024
  const total = bytes('MemTotal')
  return { used: total - bytes('MemAvailable'), total }
}

/** Schwellen wie in Fleet Monitor. */
export const LIMITS = { cpu: { warn: 70, hot: 95 }, memory: { warn: 75, hot: 95 } }

export function machineLevel(kind: keyof typeof LIMITS, percent: number): Level {
  return percent >= LIMITS[kind].hot ? 'hot' : percent >= LIMITS[kind].warn ? 'warn' : 'ok'
}
