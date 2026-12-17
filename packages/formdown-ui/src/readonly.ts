/**
 * A form one can read and not change: its values stay shown, focusable and read out, and nothing a person does
 * changes them. Each kind of control gets the platform's own means where it has one:
 *
 * - a field one types into (and the text of an "other" choice, and a long select's filter input) is `readOnly`;
 * - an inline field stops being editable;
 * - a select keeps only its chosen option choosable (a select of several: none), so it still shows and reads its value;
 *   a long select drawn as a combobox keeps its options, its input being read-only and its list not opening;
 * - a radio, a checkbox, a file field and a colour field ignore the click that would change them (the arrow keys of a
 *   radio group check a radio by clicking it), so they stay enabled and in the tab order;
 * - a choice — a checkbox, a radio group, a select, a file or colour field — is said to be unavailable (`aria-disabled`)
 *   while it keeps its focus and is read with its value: `aria-readonly` is what ARIA names for it, but Chromium does
 *   not expose it on these controls (measured in its accessibility tree), so a person would press and hear nothing;
 * - a range, which has no other means, and the offered values' buttons are disabled;
 * - a control the page defines takes `readOnly` (or `readonly`, the attribute's spelling) when it has it, `disabled`
 *   otherwise.
 *
 * Every change is remembered and only those are undone when the form is made editable again, so what the author
 * declared is left as it was; the form then applies its conditions again, which a remembered state may have outlived.
 */

/** What was there before, for each element this changed. */
const before = new WeakMap<Element, Record<string, unknown>>()
/** Elements whose click is cancelled while the form is read-only. */
const guarded = new WeakSet<Element>()

const TYPED = new Set(['text', 'email', 'number', 'tel', 'url', 'password', 'search', 'date', 'time', 'datetime-local', 'month', 'week'])
const CLICKED = new Set(['radio', 'checkbox', 'file', 'color'])

const cancel = (e: Event) => {
  if (guarded.has(e.currentTarget as Element)) e.preventDefault()
}

/** Remembers `value` of `key` the first time this element is changed, and sets the new one. */
function set<T extends Element>(el: T, key: string, value: unknown, read: (el: T) => unknown, write: (el: T, v: unknown) => void) {
  let saved = before.get(el)
  if (!saved) before.set(el, (saved = {}))
  if (!(key in saved)) saved[key] = read(el)
  write(el, value)
}

const prop = (key: string) => [(el: any) => el[key], (el: any, v: unknown) => (el[key] = v)] as const
const attr = (name: string) =>
  [
    (el: Element) => el.getAttribute(name),
    (el: Element, v: unknown) => (v === null || v === undefined ? el.removeAttribute(name) : el.setAttribute(name, String(v))),
  ] as const

function restore(el: Element) {
  guarded.delete(el)
  const saved = before.get(el)
  if (!saved) return
  for (const [key, value] of Object.entries(saved)) {
    if (key.startsWith('@')) attr(key.slice(1))[1](el, value)
    else (el as any)[key] = value
  }
  before.delete(el)
}

/** Whether this option is disabled only because its form is read-only — it still counts as one of the select's. */
export function disabledByReadonly(option: HTMLOptionElement): boolean {
  return before.get(option)?.disabled !== undefined
}

const isCustomControl = (el: Element) => el.localName.includes('-') && el.hasAttribute('name')

/** Makes the form in `container` read-only, or undoes exactly what an earlier call did. Run after every other pass. */
export function applyReadonly(container: ParentNode, on: boolean): void {
  const elements = Array.from(container.querySelectorAll<HTMLElement>('input, select, textarea, option, button, [contenteditable], [role="radiogroup"], [name]'))
  if (!on) {
    for (const el of elements) restore(el)
    return
  }
  for (const el of elements) {
    if (el instanceof HTMLInputElement) {
      if (TYPED.has(el.type)) set(el, 'readOnly', true, ...prop('readOnly'))
      else if (CLICKED.has(el.type)) {
        // A radio is said so by its group, which passes it on to each radio.
        if (el.type !== 'radio') set(el, '@aria-disabled', 'true', ...attr('aria-disabled'))
        if (!guarded.has(el)) {
          guarded.add(el)
          el.addEventListener('click', cancel)
        }
      } else if (el.type === 'range') set(el, 'disabled', true, ...prop('disabled'))
    } else if (el instanceof HTMLTextAreaElement) {
      set(el, 'readOnly', true, ...prop('readOnly'))
    } else if (el instanceof HTMLSelectElement) {
      set(el, '@aria-disabled', 'true', ...attr('aria-disabled'))
      if (el.hasAttribute('data-formdown-filtered')) continue // its combobox input stands for it
      for (const option of Array.from(el.options)) {
        if (el.multiple || !option.selected) set(option, 'disabled', true, ...prop('disabled'))
        else if (before.get(option)?.disabled !== undefined) restore(option)
      }
    } else if (el instanceof HTMLButtonElement) {
      // The values the host offers, and declining them: there is nothing to pick into a form that cannot change.
      const part = el.getAttribute('part') ?? ''
      if (/\b(suggestion|decline)\b/.test(part)) set(el, 'disabled', true, ...prop('disabled'))
    } else if (el.getAttribute('role') === 'radiogroup') {
      set(el, '@aria-disabled', 'true', ...attr('aria-disabled'))
    } else if (el.hasAttribute('contenteditable') && !(el instanceof HTMLOptionElement)) {
      set(el, '@contenteditable', 'false', ...attr('contenteditable'))
      set(el, '@aria-readonly', 'true', ...attr('aria-readonly'))
    } else if (isCustomControl(el)) {
      const name = ['readOnly', 'readonly'].find((key) => key in el)
      if (name) set(el, name, true, ...prop(name))
      else set(el, '@disabled', '', ...attr('disabled'))
    }
  }
}
