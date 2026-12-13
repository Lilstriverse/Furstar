import { useMemo } from 'react'
import type { ArchiveSnapshot } from './archive-types'
import { useArchiveStore } from './archive-store'
import { buildCharacterRows, findCharacterRow, type CharacterRow } from './archive-view'

export function useArchiveSnapshot(): ArchiveSnapshot | null {
  return useArchiveStore((state) => state.snapshot)
}

export function useCharacterRows(): CharacterRow[] {
  const snapshot = useArchiveSnapshot()

  return useMemo(() => (snapshot ? buildCharacterRows(snapshot) : []), [snapshot])
}

export function useCharacterRow(characterId: string | undefined): CharacterRow | null {
  const rows = useCharacterRows()

  return useMemo(
    () => (characterId ? findCharacterRow(rows, characterId) : null),
    [rows, characterId]
  )
}
