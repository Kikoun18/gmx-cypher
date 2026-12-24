// What a build reads, checked (R4): the server's answer for the build being planned, asked again when it changes.

import * as React from 'react'
import { postJson } from './api'
import type { BuildDraft } from './buildDraft'
import type { Input } from './lib/build/inputs'
import type { PmfLanding } from './lib/build/landing'
import type { AnswersCheck } from './lib/build/pdb2gmx'
import type { MdpSummary } from './lib/build/mdp'
import type { UmbrellaCheck } from './lib/build/windows'

/**
 * `pdb2gmx`: each sequence's answers against the force field's menus (T230), null when they can't be read; `timestep`:
 * the stages whose time step needs hydrogen masses that their methods don't have, which stops the build (8d R2a); `umbrella`: the windows' template and boxes,
 * and the temperature their widths are worked out at, when the stage is on (R2b); `mdps`: each mdp the build grompps, the
 * stages that use it and what it sets, null when it is missing or unread (R6).
 */
export interface BuildCheck { base: string; files: (Input & { found: boolean })[]; missing: Record<string, string[]>; pdb2gmx: AnswersCheck | null; timestep: string[]; umbrella: UmbrellaCheck | null; mdps: { path: string; stages: string[]; found: boolean; summary: MdpSummary | null; unread?: string }[] }

export function useBuildCheck(draft: BuildDraft, base: string | null | undefined): { check: BuildCheck | null; error: string } {
  // An answer belongs to the base folder it was asked for, and an error replaces it (review: no stale found/missing).
  const [read, setRead] = React.useState<{ base: string; check: BuildCheck | null; error: string } | null>(null)
  React.useEffect(() => {
    if (!base) return
    let alive = true
    const t = setTimeout(() => postJson<BuildCheck>('/api/build/check', { plan: draft.plan, systems: draft.systems, ifExists: draft.ifExists })
      .then(c => alive && setRead({ base, check: c, error: '' }), e => alive && setRead({ base, check: null, error: (e as Error).message })), 300)
    return () => { alive = false; clearTimeout(t) }
  }, [draft.plan, draft.systems, draft.ifExists, base])
  return base && read?.base === base ? { check: read.check, error: read.error } : { check: null, error: '' }
}

/** Where each system's PMF would land in the connected project (R8b), as `POST /api/build/landing` answers. */
export interface BuildLanding { project: { name: string; pattern: string; pathPattern: string }; systems: Record<string, PmfLanding | null>; more: number }

export function useBuildLanding(draft: BuildDraft, project: string | null | undefined, base: string | null | undefined): BuildLanding | null {
  const [landing, setLanding] = React.useState<{ key: string; landing: BuildLanding } | null>(null)
  React.useEffect(() => {
    if (!project) return
    let alive = true
    const t = setTimeout(() => postJson<BuildLanding>('/api/build/landing', { plan: draft.plan, systems: draft.systems }).then(l => alive && setLanding({ key: project, landing: l }), () => alive && setLanding(null)), 300)
    return () => { alive = false; clearTimeout(t) }
  }, [draft.plan, draft.systems, project, base])
  return project && landing?.key === project ? landing.landing : null
}
