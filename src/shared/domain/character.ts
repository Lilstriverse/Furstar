import { STATUS_PRESETS, type MovementScope } from '../contracts/constants'

export function canCharacterMoveToRealm(
  character: { homeRealmId: string; movementScope: MovementScope },
  targetRealmId: string
): boolean {
  if (character.movementScope === 'cross_realm') return true
  return character.homeRealmId === targetRealmId
}

export function resolveStatusPreset(key: string): (typeof STATUS_PRESETS)[number] | undefined {
  return STATUS_PRESETS.find((preset) => preset.key === key)
}

export function defaultStatusKey(): string {
  return STATUS_PRESETS[0].key
}
