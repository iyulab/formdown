/**
 * The "other" choice of a field: the choice that takes a value the field does not offer, and the text box it is typed
 * in. The choice carries the text as its own value, so the field reads, reports and shows it like any offered value —
 * the data holds the text itself, never the choice's name.
 *
 * While the text is empty the choice has no value to be told by: it is chosen only when the person chose it.
 */
interface Other {
  /** The radio, checkbox or option that stands for the typed value. */
  choice: HTMLInputElement | HTMLOptionElement
  /** What the field's events come from: the radio or checkbox itself, or the select. */
  field: HTMLInputElement | HTMLSelectElement
  text: HTMLInputElement
}

/** "Other" choices the person chose, whose text may still be empty. */
const chosen = new WeakSet<Element>()

export const isOtherText = (element: Element) => element.classList.contains('formdown-other-input')

function othersIn(container: ParentNode): Other[] {
  return Array.from(container.querySelectorAll<HTMLInputElement>('input.formdown-other-input')).flatMap((text): Other[] => {
    const input = text
      .closest('label')
      ?.querySelector<HTMLInputElement>('input[data-formdown-other-radio], input[data-formdown-other-checkbox]')
    if (input) return [{ choice: input, field: input, text }]
    // Compared as attributes, not built into a selector: an id can hold any character.
    const select = Array.from(container.querySelectorAll<HTMLSelectElement>('select[data-formdown-has-other]')).find(
      (s) => s.getAttribute('data-formdown-other-target') === text.id,
    )
    // The generator writes it last, after the offered options.
    const option = select?.options[select.options.length - 1]
    return select && option ? [{ choice: option, field: select, text }] : []
  })
}

/** The choice a person picks from, and the others beside it under the same name. */
function offeredValues(container: ParentNode, { choice, field }: Other): Set<string> {
  const beside =
    field instanceof HTMLSelectElement
      ? Array.from(field.options)
      : Array.from(container.querySelectorAll<HTMLInputElement>('input')).filter((i) => i.type === field.type && i.name === field.name)
  return new Set(beside.filter((c) => c !== choice).map((c) => c.value))
}

const listOf = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter((v) => v !== undefined && v !== null).map(String).filter((v) => v !== '')

/** Binds each text box to its choice: typing chooses it and is the field's edit. Bound before the fields themselves. */
export function bindOthers(container: ParentNode): void {
  for (const { choice, field, text } of othersIn(container)) {
    field.addEventListener('change', () => {
      const on = choice instanceof HTMLOptionElement ? choice.selected : choice.checked
      if (on) chosen.add(choice)
      else chosen.delete(choice)
    })
    const typed = () => {
      chosen.add(choice)
      choice.value = text.value
      if (choice instanceof HTMLOptionElement) choice.selected = true
      else choice.checked = true
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    // The field says it, as its own edit: the text box is not a field of the form.
    text.addEventListener('input', (e) => {
      e.stopPropagation()
      typed()
    })
    text.addEventListener('change', (e) => e.stopPropagation())
  }
}

/** Gives each "other" choice the value the data holds and the field does not offer. Run before values are applied. */
export function readOthers(container: ParentNode, data: Record<string, unknown>): void {
  for (const other of othersIn(container)) {
    const { choice, field } = other
    const offered = offeredValues(container, other)
    const own = listOf(data[field.name]).filter((v) => !offered.has(v))
    // Of several, the one it already holds; the rest are shown as choices of their own (`addUnlistedChoices`).
    const held = own.includes(choice.value) ? choice.value : (own[0] ?? '')
    if (held === '' && choice.value !== '' && (choice.getRootNode() as Document | ShadowRoot).activeElement !== other.text) chosen.delete(choice)
    choice.value = held
  }
}

/** Shows each "other" choice as chosen or not, with its text. Run after values and conditions are applied. */
export function showOthers(container: ParentNode, data: Record<string, unknown>): void {
  for (const { choice, field, text } of othersIn(container)) {
    const holds = choice.value !== ''
    // A checkbox group holds several values; in the others, holding one is not having chosen this.
    const single = !(field instanceof HTMLInputElement && field.type === 'checkbox')
    if (!holds && single && listOf(data[field.name]).length > 0) chosen.delete(choice)
    const on = holds || chosen.has(choice)
    if (choice instanceof HTMLInputElement) choice.checked = on
    else if (on) choice.selected = true
    else if (choice.selected) (field as HTMLSelectElement).selectedIndex = -1
    // The text being typed keeps its cursor.
    if ((text.getRootNode() as Document | ShadowRoot).activeElement !== text) text.value = choice.value
    text.disabled = field.disabled
  }
}
