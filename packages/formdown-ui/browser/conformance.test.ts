// docs/CONFORMANCE.md is the expectation: every row of its value table is drawn and measured here, in the browser's own
// constraint validation and in `validateForm`, and every form below goes through axe. A row that is no longer true fails.
import { expect } from '@open-wc/testing'
import { getSchema, validateForm } from '@formdown/core'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

interface Row { field: string; value: string; browser: string; core: string; difference: string }

/** The cells of a Markdown table row — `\|` is a bar inside a cell. */
const cells = (line: string) => line.trim().slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'))
const code = (cell: string) => /^`(.*)`$/.exec(cell)?.[1] ?? ''

const page = await (await fetch('/__wds-outside-root__/2/docs/CONFORMANCE.md')).text()
const rows: Row[] = page.split('<!-- conformance:values -->')[1].split('<!-- /conformance:values -->')[0]
  .split(/\r?\n/).filter((line) => line.startsWith('| `['))
  .map(cells).map(([field, value, browser, core, difference]) => ({ field: code(field), value: code(value), browser, core, difference }))

async function draw(content: string, configure?: (ui: FormdownUI) => void): Promise<FormdownUI> {
  const ui = document.createElement('formdown-ui') as FormdownUI
  ui.content = content
  configure?.(ui)
  document.body.appendChild(ui)
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 30))
  return ui
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
const TYPED = new Set(['text', 'password', 'email', 'url', 'tel', 'textarea', 'number'])

/** Puts a value in as a person would where a person types it — the length limits only judge what was typed. */
function enter(control: Control, value: string): void {
  if (TYPED.has(control.type)) {
    control.focus()
    if (value) document.execCommand('insertText', false, value)
  } else {
    control.value = value
  }
}

function inBrowser(ui: FormdownUI, value: string): string {
  const controls = [...ui.shadowRoot!.querySelectorAll<Control>('[name="f"]')]
  expect(controls.length, 'the field is drawn').to.be.greaterThan(0)
  const [control] = controls
  if (value) {
    enter(control, value)
    if (control.value !== value) return 'cannot hold'
    // `minlength` judges only what a person typed, and a script is no person: what can be held here is that the
    // control carries the limit, which the standard then refuses a shorter answer by.
    if ('minLength' in control && value.length < control.minLength) return 'refuses'
  }
  return controls.every((c) => c.validity.valid) ? 'accepts' : 'refuses'
}

afterEach(() => document.body.replaceChildren())

const EVERY_TYPE = `# Application
@name(Full name): [text required minlength=2 placeholder="Ann Lee" description="As on the passport"]
@secret(Password): [password]
@mail(E-mail): [email required]
@site(Website): [url]
@phone(Phone): [tel]
@bio(About you): [textarea rows=3]
@age(Age): [number min=0 max=120]
@score(Score): [range min=0 max=10]
@born(Born): [date]
@at(At): [time]
@when(When): [datetime-local]
@month(Month): [month]
@week(Week): [week]
@colour(Colour): [color]
@file(Attachment): [file]
@city(City): [select required options="Seoul,Busan,*(Another)"]
@size(Size): [radio required options="S,M,*(Another)"]
@tools(Tools): [checkbox required options="Saw,Drill,*(Another)" description="Pick at least one"]
@terms(I agree to the terms): [checkbox required]
@news(Send me news): [checkbox switch]
@go: [submit label="Send"]
@clear: [reset label="Clear"]
`

describe('the browser submission of a form', () => {
  it('holds the value of every kind of choice, under its name', async () => {
    const ui = await draw('@one: [radio options="A,B"]\n@many: [checkbox options="A,B,C"]\n@pick: [select options="A,B"]\n@yes: [checkbox]\n@other: [radio options="A,*"]', (it) => {
      it.data = { one: 'B', many: ['A', 'C'], pick: 'B', yes: true, other: 'Mine' }
    })
    const form = ui.shadowRoot!.querySelector('form')!
    expect([...new FormData(form)]).to.deep.equal([['one', 'B'], ['many', 'A'], ['many', 'C'], ['pick', 'B'], ['yes', 'true'], ['other', 'Mine']])
  })

  it('a required checkbox group is not held to its first box', async () => {
    const ui = await draw('@many: [checkbox required options="A,B"]')
    const form = ui.shadowRoot!.querySelector('form')!
    expect(ui.validate().isValid).to.equal(false)
    ui.shadowRoot!.querySelectorAll<HTMLInputElement>('[name="many"]')[1].click()
    await ui.updateComplete
    expect(form.checkValidity()).to.equal(true)
    expect(ui.validate().isValid).to.equal(true)
  })
})

describe('docs/CONFORMANCE.md: axe finds nothing', () => {
  const states: [string, (ui: FormdownUI) => Promise<void> | void][] = [
    ['as first drawn', () => {}],
    ['with its errors shown', (ui) => { expect(ui.validate().isValid).to.equal(false) }],
    ['read-only', async (ui) => { ui.readonly = true; await ui.updateComplete }],
    // The dark theme of docs/STYLING.md.
    ['in a dark theme, with its errors shown', (ui) => {
      const dark = { 'bg-primary': '#111827', 'bg-secondary': '#1f2937', 'text-primary': '#f9fafb', 'text-secondary': '#d1d5db', 'border-color': '#374151', 'accent-color': '#60a5fa', 'error-color': '#ef4444' }
      for (const [name, value] of Object.entries(dark)) ui.style.setProperty(`--formdown-${name}`, value)
      ui.validate()
    }],
  ]
  for (const [name, prepare] of states) {
    it(`in a form with every type — ${name}`, async () => {
      const ui = await draw(EVERY_TYPE)
      await prepare(ui)
      // A color measured halfway through its transition belongs to no state.
      for (const animation of ui.shadowRoot!.getAnimations()) animation.finish()
      await expect(ui).to.be.accessible()
    }).timeout(20000)
  }
})

describe('docs/CONFORMANCE.md: values', () => {
  it('has rows for every type that takes a value', () => {
    const types = new Set(rows.map((row) => /^\[([\w-]+)/.exec(row.field)![1]))
    expect([...types].sort()).to.deep.equal(['checkbox', 'date', 'datetime-local', 'email', 'month', 'number', 'password', 'radio', 'range', 'select', 'tel', 'text', 'textarea', 'time', 'url', 'week'])
  })

  for (const row of rows) {
    it(`${row.field} — ${row.value || '(empty)'}`, async () => {
      const source = `@f: ${row.field}`
      const ui = await draw(source)
      const core = validateForm({ f: row.value }, getSchema(source)).isValid ? 'accepts' : 'refuses'
      expect({ browser: inBrowser(ui, row.value), core }).to.deep.equal({ browser: row.browser, core: row.core })
      // «cannot hold» and «refuses» both keep the value out: only a real difference has to be explained.
      expect(row.difference !== '', 'a difference is explained, an agreement is not').to.equal((row.browser === 'accepts') !== (row.core === 'accepts'))
    })
  }
})
