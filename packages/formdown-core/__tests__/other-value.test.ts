import { generateFormHTML } from '../src'

describe('a value the field does not offer, in its "other" choice', () => {
    test.each([
        ['radio', '@f: [radio options="a,b,*" value="z"]', /value="z" checked[^>]*data-formdown-other-radio/],
        ['checkbox', '@f: [checkbox options="a,b,*" value="a,z"]', /value="z" checked[^>]*data-formdown-other-checkbox/],
        ['select', '@f: [select options="a,b,*" value="z"]', /<option value="z" selected>Other/],
    ])('is chosen with its text: %s', (_type, source, choice) => {
        const html = generateFormHTML(source)
        expect(html).toMatch(choice)
        expect(html).toMatch(/class="formdown-other-input"[^>]*value="z"/)
    })

    test('escapes it', () => {
        const html = generateFormHTML('@f: [radio options="a,*" value="<b>\'"]')
        expect(html).not.toContain('<b>')
    })

    test('leaves the choice empty for a value the field offers', () => {
        expect(generateFormHTML('@f: [radio options="a,b,*" value="a"]')).toMatch(/value="" [^>]*data-formdown-other-radio/)
    })
})
