/** @jest-environment jsdom */
import { FormDataBinding, generateFormHTML, getSchema, parseFormdown, validateForm } from '../src/index'

const SCRIPT = '><script>hit()</script>'
const FIELD = '\n@b: [text]'

/** The form as a page holds it. */
function draw(form: string, html?: 'escape') {
    const frame = document.createElement('div')
    frame.innerHTML = generateFormHTML(form, { html })
    return frame
}

describe('a name HTML does not allow is never written into the form', () => {
    const forms: [string, string][] = [
        ['a text field', `@a: [text ${SCRIPT}]`],
        ['a select', `@a: [select options="a" ${SCRIPT}]`],
        ['a checkbox', `@a: [checkbox ${SCRIPT}]`],
        ['a group of choices', `@a: [radio options="a,b" ${SCRIPT}]`],
        ['a range', `@a: [range ${SCRIPT}]`],
        ['a submit button', `@a: [submit ${SCRIPT}]`],
        ['a reset button', `@a: [reset ${SCRIPT}]`],
        ['a button', `@[button "a" ${SCRIPT}]`],
        ['an image', `@[image "a" src="/x.png" ${SCRIPT}]`],
        ['an inline field', `Text ___@a[text ${SCRIPT}] end`],
        ['a form', `@form[${SCRIPT}]${FIELD}`],
        ['a name with a value', `@a: [text ${SCRIPT}=1]`],
        ['a custom property', `@a: [text --y${SCRIPT}=1]`],
        ['a custom property of a form', `@form[--x${SCRIPT}=1]${FIELD}`],
    ]
    describe.each([undefined, 'escape'] as const)('html: %s', (html) => {
        it.each(forms)('%s', (_what, form) => {
            const root = draw(form, html)
            expect(root.querySelector('script')).toBeNull()
            expect(root.textContent).not.toContain('hit()')
            expect(root.querySelector('input, select, textarea, button, [data-field-name]')).not.toBeNull()
        })

        it('a slash does not start another attribute', () => {
            const root = draw(`@form[x/onsubmit="hit()"]\n@a: [text y/onfocus="hit()" z/onclick]`, html)
            const names = [...root.querySelectorAll('*')].flatMap(el => el.getAttributeNames())
            expect(names.filter(name => name.startsWith('on'))).toEqual([])
        })
    })

    it('a custom property is one property', () => {
        const root = draw('@form[--p;position:fixed;--q="1" --gap-x="2"]\n@a: [text --x;position:fixed;--y="1" --tone_1="red"]', 'escape')
        expect(root.querySelector('form')!.getAttribute('style')).toBe('--gap-x: 2')
        expect(root.querySelector('.formdown-field')!.getAttribute('style')).toBe('--tone_1: red')
    })

    it('keeps the names pages use', () => {
        const input = draw('@a: [text data-x="1" x:note="2" data.v="3" @input="4" autofocus]').querySelector('input')!
        expect(['data-x', 'x:note', 'data.v', '@input', 'autofocus'].map(name => input.getAttribute(name))).toEqual(['1', '2', '3', '4', ''])
    })

    it('says which name was left out, and where', () => {
        const { diagnostics } = parseFormdown(`@form[a/b="1"]\n@a: [text ><i> data-x="1"]`)
        expect(diagnostics!.map(d => [d.code, d.severity, d.field, d.span?.line])).toEqual([
            ['invalid-attribute-name', 'warning', undefined, 1],
            ['invalid-attribute-name', 'warning', 'a', 2],
        ])
    })
})

describe('a field named like something every object has', () => {
    it.each(['constructor', 'toString', 'hasOwnProperty'])('%s is missing until it is filled in', (name) => {
        const schema = getSchema(`@${name}*: [text]`)
        expect(validateForm({}, schema).isValid).toBe(false)
        expect(validateForm({ [name]: 'x' }, schema).isValid).toBe(true)
        expect(new FormDataBinding({ schema } as never).get(name)).toBeUndefined()
    })

    it('does not hold a condition by itself', () => {
        const schema = getSchema('@constructor: [text]\n@a*: [text visible-if="constructor"]')
        expect(validateForm({}, schema).isValid).toBe(true)
    })

    it('`__proto__` is refused with a word, since no data can hold it', () => {
        const { forms, diagnostics } = parseFormdown('@__proto__: [text]\n@__proto__x: [text]')
        expect(forms.map(field => field.name)).toEqual(['__proto__x'])
        expect(diagnostics!.map(d => d.code)).toEqual(['invalid-field-name'])
    })
})
