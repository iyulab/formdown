// The words the form shows of its own follow the host's table, with the real core.
import '../../src/formdown-ui'
import { words as ko } from '../../../formdown-core/src/words/ko'

type Ui = HTMLElement & { content: string; words: Record<string, string>; updateComplete: Promise<boolean> }

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

test('shows the host words for a value a field does not offer, and English without them', async () => {
  const ui = document.createElement('formdown-ui') as Ui
  ui.content = '@country{USA,Canada,*}: s[]\n@size{S,M,*}: r[]'
  document.body.appendChild(ui)
  await ui.updateComplete
  await tick()
  const text = () => ui.shadowRoot?.textContent ?? ui.textContent ?? ''
  const html = () => ui.shadowRoot?.innerHTML ?? ui.innerHTML
  expect(text()).toContain('Other (please specify)')

  ui.words = ko
  await ui.updateComplete
  await tick()
  expect(text()).toContain('기타 (직접 입력)')
  expect(text()).toContain('기타:')
  expect(html()).toContain('placeholder="직접 입력"')
  expect(text()).not.toContain('please specify')
  ui.remove()
})
