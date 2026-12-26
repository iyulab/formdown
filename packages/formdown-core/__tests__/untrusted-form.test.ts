/** @jest-environment jsdom */
import { generateFormHTML } from '../src/index'

const MARKUP = '<img src=x onerror=hit()>'
const draw = (form: string, html?: 'escape') => {
    const root = document.createElement('div')
    root.innerHTML = generateFormHTML(form, { html })
    return root
}

describe('text of a field is text, in any form', () => {
    it.each([
        ['the label of a button', `@[button "${MARKUP}"]`],
        ['the label of a submit button', `@go: [submit label="${MARKUP}"]`],
        ['the type of a button', `@[button "a" type='x"${MARKUP}']`],
        ['the address of an image', `@[image "a" src='x">${MARKUP}']`],
        ['the value of a range', `@a: [range value='1">${MARKUP}']`],
        ['the id of a form', `@form[id='q">${MARKUP}' action="/x"]\n@a: [text]`],
        ['the form a radio group names', `@form[id='q">${MARKUP}' action="/x"]\n@a: [radio options="x,y"]`],
        ['the form a checkbox group names', `@form[id='q">${MARKUP}' action="/x"]\n@a: [checkbox options="x,y"]`],
        ['the id of a datalist', `@datalist[id='q">${MARKUP}' options="a,b"]\n@a: [text]`],
    ])('%s', (_what, form) => {
        expect(draw(form).querySelector('img')).toBeNull()
    })

    it('keeps what stands for a match in a replacement as it was written', () => {
        const root = draw('Before "it"\n\n@a: [text placeholder="$\' $& $` $1"]\n\nAfter')
        expect(root.querySelector('input')!.placeholder).toBe("$' $& $` $1")
        expect(root.textContent!.match(/Before/g)).toHaveLength(1)
    })
})

describe('a form someone else wrote', () => {
    const attributes = (root: HTMLElement) => [...root.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.name))

    it.each([
        ['a field', '@a: [text onfocus="hit()" autofocus style="position:fixed" srcdoc="x"]'],
        ['an inline field', 'Hi ___@a[text onclick="hit()" style="position:fixed"]'],
        ['a button', '@a: [submit onclick="hit()" formaction="javascript:hit()"]'],
        ['an image', '@[image "a" src="data:image/svg+xml,x" onerror="hit()"]'],
        ['a form', '@form[action=" java\tscript:hit()" onsubmit="hit()" style="x:1"]\n@a: [text]'],
    ])('runs and styles nothing from the attributes of %s', (_what, form) => {
        const root = draw(form, 'escape')
        expect(root.querySelector('[name="a"], [data-field-name="a"], [id="a"], [type="image"]')).not.toBeNull()
        expect(attributes(root).filter((name) => /^on|^style$|^srcdoc$|^formaction$/.test(name))).toEqual([])
        expect(root.innerHTML).not.toMatch(/script:|data:/)
    })

    it('keeps the layout of a field and a form, and nothing written behind it', () => {
        const kept = draw('@form[columns="2" action="/send"]\n@a: [text width="50%" --tone="red"]', 'escape')
        expect(kept.querySelector('form')!.getAttribute('style')).toBe('--formdown-columns: 2')
        expect(kept.querySelector('form')!.getAttribute('action')).toBe('/send')
        expect(kept.querySelector('.formdown-field')!.getAttribute('style')).toBe('width: 50%; --tone: red')
        const more = draw('@a: [text width="1px;position:fixed" --tone="1;inset:0"]', 'escape')
        expect(more.innerHTML).not.toContain('style=')
    })

    it('drops a link whose scheme is spelled so that only a browser reads it', () => {
        const root = draw('[a](java&#10;script:hit()) [b](&#106;avascript:hit()) [c](javascript&colon;hit()) [d](https://example.com/?x=1&y=2#k) [e](/p?a:b)', 'escape')
        expect([...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://example.com/?x=1&y=2#k', '/p?a:b'])
        expect(root.textContent).toContain('a b c d e')
    })

    it('is drawn as written when the page trusts it', () => {
        expect(draw('@a: [text onfocus="hit()" style="color: red"]').querySelector('input')!.getAttribute('onfocus')).toBe('hit()')
    })
})
