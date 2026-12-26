import type { Level } from './usage'

export interface CpuTimes {
  busy: number
  total: number
  cores: number
}

/** Reads /proc/stat; the load only follows from two samples. */
export function parseCpu(stat: string): CpuTimes {
  const lines = stat.split('\n')
  // user nice system idle iowait irq softirq steal; user already includes guest.
  const times = lines[0].trim().split(/\s+/).slice(1, 9).map(Number)
  const total = times.reduce((sum, time) => sum + time, 0)
  return { busy: total - times[3] - times[4], total, cores: lines.filter((l) => /^cpu\d/.test(l)).length }
}

export function cpuPercent(before: CpuTimes, now: CpuTimes): number {
  const total = now.total - before.total
  return total > 0 ? Math.min(100, Math.max(0, ((now.busy - before.busy) / total) * 100)) : 0
}

/** Reads /proc/meminfo (kB) and returns bytes. */
export function parseMemory(meminfo: string): { used: number; total: number } {
  const bytes = (key: string) => Number(new RegExp(`^${key}:\\s+(\\d+)`, 'm').exec(meminfo)?.[1]) * 1024
  const total = bytes('MemTotal')
  return { used: total - bytes('MemAvailable'), total }
}

/** Same thresholds as the Fleet Monitor plugin. */
export const LIMITS = { cpu: { warn: 70, hot: 95 }, memory: { warn: 75, hot: 95 } }

export function machineLevel(kind: keyof typeof LIMITS, percent: number): Level {
  return percent >= LIMITS[kind].hot ? 'hot' : percent >= LIMITS[kind].warn ? 'warn' : 'ok'
}
