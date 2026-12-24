import * as React from 'react'
import { getJson } from '../api'

export interface VaultInfo { path: string; project?: string | null; projects: { id: string; name: string; dir: string }[]; error?: string }

/** The vault as the server reads it now, and the project chosen in it. */
export function useVault(open: boolean) {
  const [vault, setVault] = React.useState<VaultInfo | null>(null)
  const [project, setProject] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!open) return
    getJson<VaultInfo>('/api/vault').then(v => { setVault(v); setProject(id => id ?? v.project ?? v.projects?.[0]?.id ?? null) }, e => setVault({ path: '', projects: [], error: (e as Error).message }))
  }, [open])
  return { vault, project, setProject }
}
