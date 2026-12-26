import { assert, test } from 'orca/testing'
import { cpuPercent, machineLevel, parseCpu, parseMemory } from './machine'

test('berechnet die CPU-Auslastung aus zwei Messungen', () => {
  const before = parseCpu('cpu  100 0 100 700 100 0 0 0 50 0\ncpu0 1 1\ncpu1 1 1\nintr 5')
  const now = parseCpu('cpu  150 0 125 720 105 0 0 0 90 0\ncpu0 1 1\ncpu1 1 1\nintr 5')
  assert.equal(before.cores, 2)
  assert.equal(cpuPercent(before, now), 75)
  assert.equal(cpuPercent(now, now), 0)
})

test('zählt freigebbaren Speicher als frei', () => {
  const memory = parseMemory('MemTotal:  1000 kB\nMemFree:  100 kB\nMemAvailable:  400 kB\n')
  assert.deepEqual(memory, { used: 600 * 1024, total: 1000 * 1024 })
})

test('nutzt die Schwellen von Fleet Monitor', () => {
  assert.deepEqual([69, 70, 95].map((p) => machineLevel('cpu', p)), ['ok', 'warn', 'hot'])
  assert.deepEqual([74, 75, 95].map((p) => machineLevel('memory', p)), ['ok', 'warn', 'hot'])
})
