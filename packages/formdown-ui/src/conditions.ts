import { conditionStates, type ConditionalAttributes } from '@formdown/core'
import { customControlsIn, isCustomControl, setCustomControlState } from './custom-controls'

/** What a field's schema says about it that conditions act on. */
export interface ConditionalField {
  conditions?: ConditionalAttributes
  required?: boolean
}

/**
 * Whether the author declared each control disabled, read once from the markup before a condition first acts on it.
 * A condition can only disable a control further; it never enables one the author turned off.
 */
const declaredDisabled = new WeakMap<HTMLElement, boolean>()

function isDeclaredDisabled(element: HTMLElement): boolean {
  let declared = declaredDisabled.get(element)
  if (declared === undefined) {
    declared = element.hasAttribute('disabled')
    declaredDisabled.set(element, declared)
  }
  return declared
}

/**
 * Shows or hides, enables or disables, and requires each field with conditions, for the form's current
 * values. A field is hidden with its whole block (label and help included); an inline field alone. Values
 * are left as they are: hiding or disabling a field is not clearing it — whoever holds the values decides.
 */
export function applyConditions(
  container: ParentNode,
  schema: Record<string, ConditionalField>,
  data: Record<string, unknown>,
): void {
  const states = conditionStates(schema, data)
  for (const [name, field] of Object.entries(schema)) {
    if (!field.conditions) continue
    const state = states[name]
    const elements = Array.from(container.querySelectorAll<HTMLElement>('input, select, textarea, [data-field-name]'))
      .concat(customControlsIn(container))
      .filter((el) => (el.getAttribute('name') ?? el.getAttribute('data-field-name')) === name)
    for (const element of elements) {
      const block = element.closest<HTMLElement>('.formdown-field') ?? element
      block.hidden = !state.visible
      const required = Boolean(field.required) || state.required
      // Enabled only when the conditions say so and the author did not declare the control disabled.
      const declared = isDeclaredDisabled(element) // read before anything here writes the attribute
      const enabled = state.enabled && !declared
      if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
        element.disabled = !enabled
        // A radio or checkbox group is required as a whole, which the generator writes: the attribute on one box asks for that box.
        if (!(element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox'))) element.required = required
      } else if (isCustomControl(element)) {
        setCustomControlState(element, enabled, required)
      } else {
        element.setAttribute('contenteditable', enabled ? 'true' : 'false')
      }
      element.setAttribute('aria-disabled', String(!enabled))
      element.setAttribute('aria-required', String(required))
    }
  }
}
