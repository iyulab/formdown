import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// A select nobody has answered starts with nothing chosen in a real browser too — also when its choices
// come from the host after the form is drawn. A browser selects the first option of a single-line select
// that has none chosen when an option is inserted; the form must not show a choice that its data lacks.
const shops = [
  { value: 'id-1', label: '가게 1' },
  { value: 'id-2', label: '가게 2' },
]

afterEach(() => {
  document.body.replaceChildren()
})

async function settle(ui: FormdownUI): Promise<void> {
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
}

const select = (ui: FormdownUI, name: string) => ui.shadowRoot!.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!

describe('a select without a value, in a browser', () => {
  it('shows nothing chosen when the host gives its choices with the form', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@shop(가게): [select]\n\n@memo(메모): [text]'
    ui.choices = { shop: shops }
    document.body.appendChild(ui)
    await settle(ui)
    expect(select(ui, 'shop').options.length).to.be.greaterThan(0)
    expect(select(ui, 'shop').selectedIndex).to.equal(-1)
    expect(ui.data.shop ?? '').to.equal('')
  })

  it('shows nothing chosen when the host gives its choices after the form is drawn', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@shop(가게): [select]\n\n@memo(메모): [text]'
    document.body.appendChild(ui)
    await settle(ui)
    ui.choices = { shop: shops }
    await settle(ui)
    expect(select(ui, 'shop').options.length).to.be.greaterThan(0)
    expect(select(ui, 'shop').selectedIndex).to.equal(-1)
    expect(ui.data.shop ?? '').to.equal('')
  })

  it('shows nothing chosen when its own options gain a choice from the host', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@kind(종류): [select options="A,B"]'
    document.body.appendChild(ui)
    await settle(ui)
    ui.choices = { kind: [{ value: 'C', label: 'C' }] }
    await settle(ui)
    expect(select(ui, 'kind').selectedIndex).to.equal(-1)
    expect(ui.data.kind ?? '').to.equal('')
  })

  it('shows nothing chosen when its choices change while it has focus', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@shop(가게): [select]\n\n@memo(메모): [text]'
    ui.choices = { shop: shops }
    document.body.appendChild(ui)
    await settle(ui)
    select(ui, 'shop').focus()
    ui.choices = { shop: [{ value: 'id-0', label: '가게 0' }, ...shops] }
    await settle(ui)
    expect(ui.shadowRoot!.activeElement).to.equal(select(ui, 'shop'))
    expect(select(ui, 'shop').selectedIndex).to.equal(-1)
    expect(ui.data.shop ?? '').to.equal('')
  })

  it('keeps showing the chosen value when the host takes its choice away while it has focus', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@shop(가게): [select]\n\n@memo(메모): [text]'
    ui.choices = { shop: shops }
    ui.data = { shop: 'id-2' }
    document.body.appendChild(ui)
    await settle(ui)
    select(ui, 'shop').focus()
    ui.choices = { shop: [shops[0], { value: 'id-3', label: '가게 3' }] }
    await settle(ui)
    expect(ui.shadowRoot!.activeElement).to.equal(select(ui, 'shop'))
    expect(select(ui, 'shop').value).to.equal('id-2')
    expect(ui.data.shop).to.equal('id-2')
  })
})
