import type { FurstarErrorCode } from '../contracts/errors'

export interface DomainIssue {
  code: FurstarErrorCode
  message: string
}

export type DomainCheck = { ok: true } | { ok: false; issues: DomainIssue[] }

export function domainOk(): DomainCheck {
  return { ok: true }
}

export function domainFail(code: FurstarErrorCode, message: string): DomainCheck {
  return { ok: false, issues: [{ code, message }] }
}

export function combineChecks(checks: readonly DomainCheck[]): DomainCheck {
  const issues = checks.flatMap((check) => (check.ok ? [] : check.issues))
  return issues.length === 0 ? domainOk() : { ok: false, issues }
}
