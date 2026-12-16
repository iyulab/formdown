import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// A read-only form in a browser, through the element: nothing a person does changes a value or fires an event, and
// turning it off gives the form back.
const settle = async (ui: FormdownUI) => {
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
}

const EVENTS = ['formdown-change', 'formdown-data-update', 'formdown-suggestion-pick', 'formdown-suggestion-decline', 'formdown-file-pick']

async function mount(content: string, data: Record<string, unknown>, extra: Partial<FormdownUI> = {}) {
  const ui = document.createElement('formdown-ui') as FormdownUI
  ui.content = content
  ui.data = data
  Object.assign(ui, extra)
  ui.readonly = true
  document.body.appendChild(ui)
  await settle(ui)
  const fired: string[] = []
  for (const type of EVENTS) ui.addEventListener(type, () => fired.push(type))
  return { ui, fired, root: ui.shadowRoot! }
}

afterEach(() => {
  document.body.replaceChildren()
})

const CONTENT = [
  '@title: [text]',
  '@kind: [radio options="a,b,c"]',
  '@ok: [checkbox]',
  '@size: [select options="s,m,l"]',
].join('\n')
const DATA = { title: 'Pump 3', kind: 'a', ok: true, size: 'm' }

describe('a read-only form, in a browser', () => {
  it('takes no click on a radio, a checkbox or an option, and fires nothing', async () => {
    const { ui, fired, root } = await mount(CONTENT, DATA)
    root.querySelector<HTMLInputElement>('input[name="kind"][value="b"]')!.click()
    root.querySelector<HTMLInputElement>('input[name="ok"]')!.click()
    await settle(ui)
    expect(root.querySelector<HTMLInputElement>('input[name="kind"][value="a"]')!.checked).to.equal(true)
    expect(root.querySelector<HTMLInputElement>('input[name="kind"][value="b"]')!.checked).to.equal(false)
    expect(root.querySelector<HTMLInputElement>('input[name="ok"]')!.checked).to.equal(true)
    expect(ui.data).to.deep.equal(DATA)
    expect(fired).to.deep.equal([])
  })

  it('puts back and keeps quiet about a change that got through anyway', async () => {
    const { ui, fired, root } = await mount(CONTENT, DATA)
    const title = root.querySelector<HTMLInputElement>('input[name="title"]')!
    expect(title.readOnly).to.equal(true)
    title.value = 'typed'
    title.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }))
    const size = root.querySelector<HTMLSelectElement>('select[name="size"]')!
    size.value = 'l'
    size.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(ui)
    expect([title.value, size.value]).to.deep.equal(['Pump 3', 'm'])
    expect(ui.data).to.deep.equal(DATA)
    expect(fired).to.deep.equal([])
  })

  it('offers no value to pick and nothing to decline', async () => {
    const { ui, fired, root } = await mount(CONTENT, DATA, {
      fieldStates: { title: { suggestions: ['Pump 4'], decline: 'None of these' } },
    })
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[part~="suggestion"], [part~="decline"]'))
    expect(buttons.length).to.equal(2)
    for (const b of buttons) {
      expect(b.disabled).to.equal(true)
      b.click()
    }
    await settle(ui)
    expect(fired).to.deep.equal([])
  })

  it('a long select drawn as a combobox shows its value and does not open', async () => {
    const options = Array.from({ length: 30 }, (_, i) => `o${i}`).join(',')
    const { ui, root } = await mount(`@pick: [select options="${options}"]`, { pick: 'o7' })
    const input = root.querySelector<HTMLInputElement>('.formdown-select-filter-input')!
    expect(input.readOnly).to.equal(true)
    expect(input.value).to.equal('o7')
    input.click()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await settle(ui)
    expect(root.querySelector<HTMLElement>('.formdown-select-filter-list')!.hidden).to.equal(true)
  })

  it('turned off, takes changes again and reports them', async () => {
    const { ui, fired, root } = await mount(CONTENT, DATA)
    ui.readonly = false
    await settle(ui)
    expect(root.querySelector<HTMLInputElement>('input[name="title"]')!.readOnly).to.equal(false)
    expect(Array.from(root.querySelectorAll<HTMLOptionElement>('select[name="size"] option')).every((o) => !o.disabled)).to.equal(true)
    root.querySelector<HTMLInputElement>('input[name="kind"][value="b"]')!.click()
    await settle(ui)
    expect(ui.data.kind).to.equal('b')
    expect(fired).to.include('formdown-change')
  })

  it('a form never made read-only is drawn as it always was', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = CONTENT
    ui.data = DATA
    document.body.appendChild(ui)
    await settle(ui)
    const root = ui.shadowRoot!
    expect(ui.hasAttribute('readonly')).to.equal(false)
    expect(root.querySelector('[readonly], [aria-readonly], [aria-disabled="true"], option[disabled], button[disabled]')).to.equal(null)
  })
})
