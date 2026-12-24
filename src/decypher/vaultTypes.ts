// What GET /api/decypher/vault answers (server/decypher.ts): the vault's RDFs and PMFs by project and row.

import type { RunRecord } from '../lib/record'

export interface VaultRun {
  job: string; title: string; groups: RunRecord['groups']; frames: RunRecord['frames']; bin: number | null; structure: string | null
  /** Its trajectory, where this machine still has it, and the frames it was asked to read (R6b). */
  trajectory: string | null; asked: Record<string, string>
  /** `space`: not one of this runner's jobs, but the record copy kept in the vault's gmx-cypher space when it was sent (R14c). */
  from?: 'space'
}
export interface VaultRdf {
  id: string; column: string; slot: string; time: string
  /** Each curve's file by its path in the vault and its name as uploaded. */
  curves: { label: string; file: string; name: string; xCol: number; yCol: number; xScale: number }[]
  /** The gmx-cypher run that wrote its file: one of this runner's jobs, else the record copy in the vault's space. */
  run: VaultRun | null
  /** For a PMF, which has no `curves` here: its method, null where the project doesn't say one, its temperature, and whether it has an error. */
  pmf?: { method: string | null; temp: number; band: boolean }
}
/** What GET /api/decypher/vault/pmf answers: a PMF as its file has it and its σ, in nm and kJ/mol; `band`: what σ is of; `centres`: its windows'. */
export interface VaultPmf { kind: string; method: string; temp: number; x: number[]; y: number[]; sd: number[] | null; band: string | null; centres: number[]; notes: string[]; file: string }
export interface VaultRow { id: string; name: string; seq: string; structures: { file: string; name: string; format: 'gro' | 'pdb'; atoms: number; title: string }[]; rdfs: VaultRdf[] }
export interface VaultRdfs { path: string; projects: { id: string; name: string; rows: VaultRow[] }[] }
