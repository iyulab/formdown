// A read-only form: what each kind of control is given, and that turning it off gives back exactly what was there.
jest.mock('@formdown/core', () => jest.requireActual('../../formdown-core/src/conditions'))

import { applyReadonly } from '../src/readonly'
import { applyConditions } from '../src/conditions'

function form() {
  const container = document.createElement('div')
  container.innerHTML = `
    <input type="text" name="title" value="Pump 3">
    <input type="text" name="total" value="12" readonly>
    <input type="text" name="locked" value="x" disabled>
    <textarea name="body">notes</textarea>
    <input type="date" name="day" value="2026-12-12">
    <div role="radiogroup" part="radio-group">
      <label><input type="radio" name="kind" value="a" checked>a</label>
      <label><input type="radio" name="kind" value="b">b</label>
    </div>
    <input type="checkbox" name="ok" checked>
    <input type="file" name="doc">
    <input type="range" name="level" value="3">
    <select name="size"><option value="s">S</option><option value="m" selected>M</option><option value="l" disabled>L</option></select>
    <select name="tags" multiple><option value="x" selected>X</option><option value="y">Y</option></select>
    <span contenteditable="true" data-field-name="memo">memo</span>
    <button type="button" part="suggestion">Pump 4</button>
    <button type="button" part="decline">None</button>`
  document.body.replaceChildren(container)
  return container
}

const q = <T extends Element>(c: ParentNode, s: string) => c.querySelector<T>(s)!

/** Everything a person could change, as it stands. */
function snapshot(c: ParentNode) {
  return Array.from(c.querySelectorAll<HTMLElement>('input, textarea, select, option, button, [contenteditable], [role]')).map((el) => ({
    tag: el.localName,
    readOnly: (el as HTMLInputElement).readOnly,
    disabled: (el as HTMLInputElement).disabled,
    attrs: Array.from(el.attributes).map((a) => `${a.name}=${a.value}`).sort().join(' '),
  }))
}

describe('applyReadonly', () => {
  it('a control the page defines is made read-only by whichever name it has, disabled only without one', () => {
    customElements.define('x-camel', class extends HTMLElement { readOnly = false })
    customElements.define('x-lower', class extends HTMLElement { readonly = false })
    customElements.define('x-none', class extends HTMLElement {})
    const c = document.createElement('div')
    c.innerHTML = '<x-camel name="a"></x-camel><x-lower name="b"></x-lower><x-none name="c"></x-none>'
    document.body.replaceChildren(c)
    const state = () => ['x-camel', 'x-lower', 'x-none'].map((tag) => {
      const el = q<HTMLElement & { readOnly?: boolean; readonly?: boolean }>(c, tag)
      return [el.readOnly ?? el.readonly, el.hasAttribute('disabled')]
    })
    applyReadonly(c, true)
    expect(state()).toEqual([[true, false], [true, false], [undefined, true]])
    applyReadonly(c, false)
    expect(state()).toEqual([[false, false], [false, false], [undefined, false]])
  })

  it('off on a form never made read-only changes nothing', () => {
    const c = form()
    const was = snapshot(c)
    applyReadonly(c, false)
    expect(snapshot(c)).toEqual(was)
  })

  it('makes fields one types into read-only, and keeps the answer of a choice enabled', () => {
    const c = form()
    applyReadonly(c, true)
    for (const name of ['title', 'body', 'day']) expect(q<HTMLInputElement>(c, `[name="${name}"]`).readOnly).toBe(true)
    // Every radio stays enabled — the arrow keys reach the answer, and its click is what is cancelled.
    expect(Array.from(c.querySelectorAll<HTMLInputElement>('[name="kind"]')).map((r) => r.disabled)).toEqual([false, false])
    expect(q(c, '[role="radiogroup"]').getAttribute('aria-disabled')).toBe('true')
    expect(q<HTMLInputElement>(c, '[name="ok"]').disabled).toBe(false)
    expect(q(c, '[name="ok"]').getAttribute('aria-disabled')).toBe('true')
    expect(q(c, '[data-field-name="memo"]').getAttribute('aria-readonly')).toBe('true')
    expect(q<HTMLInputElement>(c, '[name="level"]').disabled).toBe(true)
    expect(q(c, '[data-field-name="memo"]').getAttribute('contenteditable')).toBe('false')
    expect(Array.from(c.querySelectorAll('button')).map((b) => b.disabled)).toEqual([true, true])
  })

  it('leaves only the chosen option of a select choosable, and none of a select of several', () => {
    const c = form()
    applyReadonly(c, true)
    expect(Array.from(q<HTMLSelectElement>(c, '[name="size"]').options).map((o) => o.disabled)).toEqual([true, false, true])
    expect(Array.from(q<HTMLSelectElement>(c, '[name="tags"]').options).map((o) => o.disabled)).toEqual([true, true])
    expect(q<HTMLSelectElement>(c, '[name="size"]').value).toBe('m')
  })

  // A radio's cancelled click is measured in a browser (browser/readonly.test.ts): jsdom does not put the group back.
  it('cancels the click that would change a checkbox', () => {
    const c = form()
    applyReadonly(c, true)
    q<HTMLInputElement>(c, '[name="ok"]').click()
    expect(q<HTMLInputElement>(c, '[name="ok"]').checked).toBe(true)
  })

  it('off gives back exactly what was there, the declared read-only and disabled included', () => {
    const c = form()
    const was = snapshot(c)
    applyReadonly(c, true)
    applyReadonly(c, true) // again, as every redraw does
    applyReadonly(c, false)
    expect(snapshot(c)).toEqual(was)
    expect(q<HTMLInputElement>(c, '[name="total"]').readOnly).toBe(true)
    expect(q<HTMLInputElement>(c, '[name="locked"]').disabled).toBe(true)
    // The clicks count again.
    q<HTMLInputElement>(c, '[name="ok"]').click()
    expect(q<HTMLInputElement>(c, '[name="ok"]').checked).toBe(false)
  })

  it('an option chosen while read-only (the host set the value) becomes the one choosable', () => {
    const c = form()
    applyReadonly(c, true)
    const size = q<HTMLSelectElement>(c, '[name="size"]')
    size.value = 's'
    applyReadonly(c, true)
    expect(Array.from(size.options).map((o) => o.disabled)).toEqual([false, true, true])
    applyReadonly(c, false)
    expect(Array.from(size.options).map((o) => o.disabled)).toEqual([false, false, true])
  })

  it('a field its conditions disable stays disabled after the round trip, once they are applied again', () => {
    const c = form()
    const schema = { level: { conditions: { disabledIf: { field: 'ok', operator: 'truthy' as const } } } }
    applyConditions(c, schema, { ok: false })
    applyReadonly(c, true)
    applyConditions(c, schema, { ok: true }) // the host's data changed while read-only
    applyReadonly(c, true)
    applyReadonly(c, false)
    applyConditions(c, schema, { ok: true }) // as the element does when read-only is turned off
    expect(q<HTMLInputElement>(c, '[name="level"]').disabled).toBe(true)
  })
})
