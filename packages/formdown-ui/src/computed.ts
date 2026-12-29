import type { Computation } from '@formdown/core'

/**
 * What the computed fields hold for `data`, where it differs from what `data` holds: a number as text, or empty while
 * a field it reads has none. Fields are worked out in order, so one may read another worked out before it.
 */
export function computedValues(found: Map<string, Computation>, data: Record<string, unknown>): Record<string, string> {
  const values: Record<string, unknown> = { ...data }
  const changed: Record<string, string> = {}
  for (const [name, computation] of found) {
    const value = computation.evaluate(values)
    const text = value === undefined ? '' : String(value)
    if (String(values[name] ?? '') !== text) changed[name] = text
    values[name] = text
  }
  return changed
}
