import { expect } from '@open-wc/testing'
import '../src/formdown-ui.ts'
import type { FormdownUI } from '../src/formdown-ui.ts'

// A page that allows no inline styles. The policy cannot be taken back, so this file is its own page.
const refused: string[] = []

before(() => {
  document.addEventListener('securitypolicyviolation', (event) => refused.push(event.violatedDirective))
  const policy = document.createElement('meta')
  policy.httpEquiv = 'Content-Security-Policy'
  policy.content = "style-src 'self'"
  document.head.append(policy)
})

async function mount(content: string): Promise<ShadowRoot> {
  const ui = document.createElement('formdown-ui') as FormdownUI
  ui.content = content
  document.body.append(ui)
  await ui.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 50))
  return ui.shadowRoot!
}

describe('a page that allows no inline styles', () => {
  it('drops a style attribute', async () => {
    const plain = document.createElement('div')
    document.body.append(plain)
    plain.innerHTML = '<i style="width: 40px; display: block"></i>'
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect((plain.firstElementChild as HTMLElement).style.width).to.equal('')
    expect(refused.length).to.be.greaterThan(0)
  })

  it('still draws what the author wrote, and reports nothing', async () => {
    refused.length = 0
    const root = await mount('@form[id="f" gap="7px" --mine="3px"]\n\n@a: [text width=120px --field="5px"]\n@b: [text style="color: rgb(1, 2, 3)"]')
    const a = root.querySelector<HTMLElement>('[data-field-name="a"], [name="a"]')!.closest<HTMLElement>('.formdown-field')!
    expect(a.getBoundingClientRect().width).to.equal(120)
    expect(a.style.getPropertyValue('--field').trim()).to.equal('5px')
    expect(getComputedStyle(root.querySelector<HTMLElement>('[name="b"]')!).color).to.equal('rgb(1, 2, 3)')
    const form = root.querySelector<HTMLElement>('form#f')!
    expect(form.style.getPropertyValue('--formdown-gap').trim()).to.equal('7px')
    expect(form.style.getPropertyValue('--mine').trim()).to.equal('3px')
    expect(root.querySelector('[data-formdown-style]')).to.equal(null)
    expect(refused).to.deep.equal([])
  })

  it('does not run a script written in the body', async () => {
    const root = await mount('<script>window.ranInBody = true</script>\n\n@a: [text width=120px]')
    expect(root.querySelector('[name="a"]')).to.not.equal(null)
    expect((window as unknown as { ranInBody?: boolean }).ranInBody).to.equal(undefined)
  })
})
