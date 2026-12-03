import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// The text box of an "other" choice sits inside the choice's label: in a browser, clicking and typing there must not
// be taken by the label, and the cursor must stay where it is while the field reports each edit.
const settle = async (ui: FormdownUI) => {
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('an "other" choice, in a browser', () => {
  for (const type of ['radio', 'checkbox', 'select']) {
    it(`takes text typed into it, the cursor staying: ${type}`, async () => {
      const ui = document.createElement('formdown-ui') as FormdownUI
      ui.content = `@f: [${type} options="a,b,*"]`
      document.body.appendChild(ui)
      await settle(ui)
      const text = ui.shadowRoot!.querySelector<HTMLInputElement>('.formdown-other-input')!
      text.focus()
      text.click()
      for (const typed of ['xz', 'xyz']) {
        // As a keystroke leaves it: the new text with the cursor after the character typed.
        text.value = typed
        text.setSelectionRange(typed.length - 1, typed.length - 1)
        text.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }))
        await settle(ui)
        expect(text.selectionStart).to.equal(typed.length - 1)
      }
      expect(ui.shadowRoot!.activeElement).to.equal(text)
      expect(ui.data).to.deep.equal({ f: type === 'checkbox' ? ['xyz'] : 'xyz' })
      const chosen = ui.shadowRoot!.querySelector<HTMLInputElement | HTMLSelectElement>(type === 'select' ? 'select' : 'input:checked')!
      expect(chosen.value).to.equal('xyz')
    })
  }

  it('shows nothing chosen in a select without a value', async () => {
    const ui = document.createElement('formdown-ui') as FormdownUI
    ui.content = '@f: [select options="a,b,*"]'
    document.body.appendChild(ui)
    await settle(ui)
    expect(ui.shadowRoot!.querySelector('select')!.selectedIndex).to.equal(-1)
  })
})
