import type { MachineInfo } from '../types'

const STORAGE_KEY = 'whistle_custom_machines'

interface StoredMachine {
  name: string
  ip: string
}

function readMachines(): StoredMachine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw)
      return []
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.every(isStoredMachine))
      return parsed
    return []
  }
  catch {
    return []
  }
}

function isStoredMachine(v: unknown): v is StoredMachine {
  if (typeof v !== 'object' || v === null)
    return false
  const obj = v as Record<string, unknown>
  return typeof obj.name === 'string' && typeof obj.ip === 'string'
}

function writeMachines(machines: StoredMachine[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(machines))
}

/** Add a machine with both name and ip. Deduplicates by ip. */
export function addMachine(name: string, ip: string): void {
  const trimmedIp = ip.trim()
  const trimmedName = name.trim()
  if (!trimmedIp)
    return
  const machines = readMachines()
  if (machines.some(m => m.ip === trimmedIp))
    return
  writeMachines([...machines, { name: trimmedName || trimmedIp, ip: trimmedIp }])
}

/** Remove a machine by ip. */
export function removeMachine(ip: string): void {
  writeMachines(readMachines().filter(m => m.ip !== ip))
}

/** Get all custom machines as MachineInfo[]. */
export function getMachines(): MachineInfo[] {
  return readMachines().map(m => ({
    ip: m.ip,
    create_name: m.name,
  }))
}

/** Clear all custom machines. */
export function clearMachines(): void {
  localStorage.removeItem(STORAGE_KEY)
}
