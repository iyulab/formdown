// What a host reads from `data` is what the fields show: the defaults the content writes are in it.
import '../../src/formdown-ui'

type Ui = HTMLElement & {
  content: string
  data: Record<string, unknown>
  updateComplete: Promise<boolean>
  updateField(name: string, value: unknown): void
}

async function mount(content: string, data?: Record<string, unknown>) {
  const ui = document.createElement('formdown-ui') as Ui
  ui.content = content
  if (data) ui.data = data
  document.body.appendChild(ui)
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 0))
  return ui
}

const input = (ui: Ui, name: string) => ui.shadowRoot!.querySelector<HTMLInputElement>(`[name="${name}"]`)!

afterEach(() => {
  document.body.innerHTML = ''
})

const form = '@city: [text value="Seoul"]\n@note: [text]'

test('reads the defaults before anyone edits', async () => {
  expect((await mount(form)).data).toEqual({ city: 'Seoul' })
})

test('keeps them beside an edit, and gives way to what was put in, blank too', async () => {
  const ui = await mount(form)
  input(ui, 'note').value = 'hi'
  input(ui, 'note').dispatchEvent(new Event('input', { bubbles: true }))
  expect(ui.data).toEqual({ city: 'Seoul', note: 'hi' })
  ui.updateField('city', '')
  expect(ui.data).toEqual({ city: '', note: 'hi' })
})

test('a default the host did not put in goes with the content that wrote it', async () => {
  const ui = await mount(form, { note: 'hi' })
  ui.updateField('note', 'there')
  ui.content = '@city: [text value="Busan"]\n@note: [text]'
  await ui.updateComplete
  expect(ui.data).toEqual({ city: 'Busan', note: 'there' })
})
