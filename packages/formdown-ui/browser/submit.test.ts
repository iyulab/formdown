import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// Submitting a form drawn by the element, in a browser: the element validates, fires `form-submit`, and lets the browser
// submit only a form that declares an action; inline fields are part of what the browser submits.
const settle = async (ui: FormdownUI) => {
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
}

async function mount(content: string, data: Record<string, unknown> = {}) {
  const ui = document.createElement('formdown-ui') as FormdownUI
  ui.content = content
  ui.data = data
  document.body.appendChild(ui)
  await settle(ui)
  const root = ui.shadowRoot!
  const submits: CustomEvent[] = []
  ui.addEventListener('form-submit', (event) => submits.push(event as CustomEvent))
  // Registered after the element's own listener, so it sees what the element decided; it then always stops the
  // browser, so a submission the element lets through does not leave the test page.
  const native: { prevented: boolean }[] = []
  root.addEventListener('submit', (event) => {
    native.push({ prevented: event.defaultPrevented })
    event.preventDefault()
  })
  return { ui, root, submits, native }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('submitting a form, in a browser', () => {
  it('fires form-submit with the data, and keeps a form without an action on the page', async () => {
    const { ui, root, submits, native } = await mount('@name*: []\n\n@[submit "Send"]', { name: 'Ada' })
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(1)
    expect(submits[0].detail.formData).to.deep.equal({ name: 'Ada' })
    expect(submits[0].detail.formId).to.equal(root.querySelector('form')!.id)
    expect(submits[0].cancelable && submits[0].composed).to.equal(true)
    expect(native).to.deep.equal([{ prevented: true }])
  })

  it('lets the browser submit a form that declares an action, unless the host cancels', async () => {
    const { ui, root, submits, native } = await mount('@form[action="/sink" method="GET"]\n@name: []\n\n@[submit "Send"]', { name: 'Ada' })
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(1)
    expect(native).to.deep.equal([{ prevented: false }])

    ui.addEventListener('form-submit', (event) => event.preventDefault())
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
    await settle(ui)
    expect(native[1]).to.deep.equal({ prevented: true })
  })

  it('does not submit a form that fails validation, and fires nothing', async () => {
    // An empty required inline field passes the browser's own check (it is not a control) and fails the form's.
    const { ui, root, submits, native } = await mount('Due ___@due[text required].\n\n@[submit "Send"]')
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(0)
    expect(native).to.deep.equal([{ prevented: true }])
  })

  it('puts inline fields in the browser submission, under their names', async () => {
    const { root } = await mount('@name: []\n\nDue ___@due[date] and ___@q[number min=1].', { name: 'A', due: '2026-12-24', q: 3 })
    const form = root.querySelector('form')!
    const sent = Object.fromEntries(new FormData(form))
    expect(sent).to.deep.equal({ name: 'A', due: '2026-12-24', q: '3' })
  })

  it('validates, reports and sends only the form that was submitted, where there are several', async () => {
    const content = '@form[id="login"]\n@user*: []\n\n@[submit "Sign in"]\n\n@form[id="register"]\nMail me at ___@email[email required].\n\n@[submit "Join"]'
    const { ui, root, submits, native } = await mount(content, { user: 'ada' })
    const errors = () => Array.from(root.querySelectorAll('[data-formdown-error-for]')).map((el) => el.getAttribute('data-formdown-error-for'))

    // The register form's empty required field neither blocks the login form nor gets an error drawn.
    root.querySelector<HTMLButtonElement>('button[type="submit"][form="login"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(1)
    expect(submits[0].detail.formId).to.equal('login')
    expect(submits[0].detail.formData).to.deep.equal({ user: 'ada' })
    expect(errors()).to.deep.equal([])

    // The register form is blocked by its own field, and the error is drawn on that field only. (An inline field is
    // not a control, so the browser's own check lets the submission through to the form's.)
    root.querySelector<HTMLButtonElement>('button[type="submit"][form="register"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(1)
    expect(native[1]).to.deep.equal({ prevented: true })
    expect(errors()).to.deep.equal(['email'])

    // Submitting the login form again leaves the error drawn on the register form's field.
    root.querySelector<HTMLButtonElement>('button[type="submit"][form="login"]')!.click()
    await settle(ui)
    expect(submits.length).to.equal(2)
    expect(errors()).to.deep.equal(['email'])
  })
})
