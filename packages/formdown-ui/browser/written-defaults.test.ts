import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// A default written on a field was drawn and then cleared: the element shows its data, which did not have it.
// A file field cannot be filled in; one that writes a value leaves the others theirs.
const CONTENT = [
  '@doc: [file value="a.txt"]',
  '@name: [text value="Ann"]', '@plan{a,b}: [radio value="b"]', '@size{s,m}: [select value="m"]',
  '@tags{p,q,r}: [checkbox value="p,r"]', '@agree: [checkbox checked]', '@count: [number value="3"]',
].join('\n\n')

async function mount(data?: Record<string, unknown>) {
  const ui = document.createElement('formdown-ui') as FormdownUI
  ui.content = CONTENT
  if (data) ui.data = data
  document.body.appendChild(ui)
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
  const form = () => [...new FormData(ui.shadowRoot!.querySelector<HTMLInputElement>('[name=name]')!.form!)].filter(([name]) => name !== 'doc').map((entry) => entry.join('=')).sort()
  return { ui, form }
}

afterEach(() => document.body.replaceChildren())

describe('a default written on a field, in a browser', () => {
  it('is shown and submitted', async () => {
    const { form } = await mount()
    expect(form()).to.deep.equal(['agree=true', 'count=3', 'name=Ann', 'plan=b', 'size=m', 'tags=p', 'tags=r'])
  })

  it('gives way to the data the host sets, an empty value included', async () => {
    const { form } = await mount({ name: '', plan: 'a', agree: false })
    expect(form()).to.deep.equal(['count=3', 'name=', 'plan=a', 'size=m', 'tags=p', 'tags=r'])
  })

  it('follows the content when it is written again, and front matter wins over the field', async () => {
    const { ui } = await mount()
    const name = () => ui.shadowRoot!.querySelector<HTMLInputElement>('[name=name]')!.value
    ui.content = '@name: [text value="Bo"]'
    await ui.updateComplete
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(name()).to.equal('Bo')
    ui.content = '---\nname: Cy\n---\n@name: [text value="Bo"]'
    await ui.updateComplete
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(name()).to.equal('Cy')
  })

  it('keeps the other defaults once a field is edited, and reset returns to them', async () => {
    const { ui, form } = await mount()
    const input = ui.shadowRoot!.querySelector<HTMLInputElement>('[name=name]')!
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await ui.updateComplete
    expect(form()).to.deep.equal(['agree=true', 'count=3', 'name=', 'plan=b', 'size=m', 'tags=p', 'tags=r'])
    ui.reset()
    await ui.updateComplete
    expect(form()).to.include('name=Ann')
  })

  it('leaves a chosen file alone while other fields are edited, and reset clears it', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@doc: [file]\n\n@name: [text]'
    ui.data = { doc: '' }
    document.body.appendChild(ui)
    await ui.updateComplete
    const field = <T extends Element>(name: string) => ui.shadowRoot!.querySelector<T & HTMLInputElement>(`[name=${name}]`)!
    const chosen = new DataTransfer()
    chosen.items.add(new File(['x'], 'x.txt'))
    field('doc').files = chosen.files
    field('doc').dispatchEvent(new Event('change', { bubbles: true }))
    field('name').value = 'Ann'
    field('name').dispatchEvent(new Event('input', { bubbles: true }))
    await ui.updateComplete
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(field('doc').files!.length).to.equal(1)
    ui.reset()
    await ui.updateComplete
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(field('doc').files!.length).to.equal(0)
  })
})
