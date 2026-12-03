// The "other" choice — the one that takes a value the field does not offer — through the real generator and component.
import '../../src/formdown-ui'

type Ui = HTMLElement & { content: string; data: Record<string, unknown>; updateComplete: Promise<boolean> }

const settled = async (ui: Ui) => {
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 0))
}
async function mount(content: string, data: Record<string, unknown> = {}) {
  const ui = document.createElement('formdown-ui') as Ui
  ui.content = content
  ui.data = data
  document.body.appendChild(ui)
  await settled(ui)
  return ui
}
const text = (ui: Ui) => ui.shadowRoot!.querySelector<HTMLInputElement>('.formdown-other-input')!
const checked = (ui: Ui) => Array.from(ui.shadowRoot!.querySelectorAll<HTMLInputElement>('input[name="f"]')).filter((i) => i.checked).map((i) => i.value)
const select = (ui: Ui) => ui.shadowRoot!.querySelector('select')!
const type = async (ui: Ui, value: string) => {
  text(ui).focus()
  text(ui).value = value
  text(ui).dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await settled(ui)
}
const radio = '@f: [radio options="a,b,*"]'
const group = '@f: [checkbox options="a,b,*"]'
const list = '@f: [select options="a,b,*"]'

afterEach(() => {
  document.body.innerHTML = ''
})

test.each([radio, group])('nothing is chosen while the field has no value: %s', async (content) => {
  for (const data of [{}, { f: '' }]) {
    const ui = await mount(content, data)
    expect(checked(ui)).toEqual([])
    ui.remove()
  }
})

test('a select with no value does not show its "other" option as chosen', async () => {
  expect(select(await mount(list)).selectedIndex).toBe(-1)
})

test('the typed text is the value of a radio group, as one edit of the field', async () => {
  const ui = await mount(radio, { f: 'a' })
  const edits: unknown[] = []
  ui.addEventListener('formdown-change', (e) => edits.push((e as CustomEvent).detail))
  await type(ui, '방문')
  expect(ui.data).toEqual({ f: '방문' })
  expect(checked(ui)).toEqual(['방문'])
  expect(edits).toHaveLength(1)
})

test('the typed text is one of the values of a checkbox group', async () => {
  const ui = await mount(group, { f: ['a'] })
  await type(ui, '방문')
  expect(ui.data).toEqual({ f: ['a', '방문'] })
  await type(ui, '방문 상담')
  expect(ui.data).toEqual({ f: ['a', '방문 상담'] })
})

test('the typed text is the value of a select, not a field of its own', async () => {
  const ui = await mount(list)
  await type(ui, '방문')
  expect(ui.data).toEqual({ f: '방문' })
  expect(select(ui).value).toBe('방문')
})

test.each([radio, group])('a value the field does not offer is shown in its "other" choice: %s', async (content) => {
  const ui = await mount(content, { f: content === group ? ['a', 'zzz'] : 'zzz' })
  expect(checked(ui)).toContain('zzz')
  expect(text(ui).value).toBe('zzz')
})

test('a value a select does not offer is shown in its "other" option', async () => {
  const ui = await mount(list, { f: 'zzz' })
  expect([select(ui).value, text(ui).value]).toEqual(['zzz', 'zzz'])
})

test('a checkbox group keeps every value it does not offer', async () => {
  const ui = await mount(group, { f: ['zzz', 'yyy'] })
  expect(checked(ui).sort()).toEqual(['yyy', 'zzz'])
  const a = ui.shadowRoot!.querySelector<HTMLInputElement>('input[value="a"]')!
  a.click()
  await settled(ui)
  expect([...(ui.data.f as string[])].sort()).toEqual(['a', 'yyy', 'zzz'])
})

test('choosing it with no text yet stays chosen, and another choice takes it back', async () => {
  const ui = await mount(radio, { f: 'a' })
  ui.shadowRoot!.querySelector<HTMLInputElement>('[data-formdown-other-radio]')!.click()
  await settled(ui)
  expect(ui.data.f).toBe('')
  expect(checked(ui)).toEqual([''])
  ui.shadowRoot!.querySelector<HTMLInputElement>('input[value="b"]')!.click()
  await settled(ui)
  expect([ui.data.f, checked(ui)]).toEqual(['b', ['b']])
  ui.data = {}
  await settled(ui)
  expect(checked(ui)).toEqual([])
})

test('the text goes when the host clears or replaces the value', async () => {
  const ui = await mount(radio, { f: 'zzz' })
  ui.data = { f: 'a' }
  await settled(ui)
  expect([checked(ui), text(ui).value]).toEqual([['a'], ''])
  ui.data = { f: 'yyy' }
  await settled(ui)
  ui.data = {}
  await settled(ui)
  expect([checked(ui), text(ui).value]).toEqual([[], ''])
})

test('the text box follows a field its conditions disable', async () => {
  const ui = await mount('@on: [checkbox]\n\n@f: [radio options="a,b,*" enabled-if="on=true"]', { on: false })
  expect(text(ui).disabled).toBe(true)
  ui.data = { on: true }
  await settled(ui)
  expect(text(ui).disabled).toBe(false)
})
