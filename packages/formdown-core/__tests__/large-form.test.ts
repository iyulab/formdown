import { generateFormHTML } from '../src/index'

// A form of 16,000 fields: read once per field it took half a minute, in one pass well under a second
describe('a form with very many fields', () => {
    const count = 16_000

    test.each([
        ['inline fields on one line', '___@'.repeat(count)],
        ['inline fields with a name each', Array.from({ length: count }, (_, i) => `___@f${i}`).join(' ')],
        ['block fields', Array.from({ length: count }, (_, i) => `@f${i}: [text]`).join('\n')],
        ['lines that look like table rows and are no table', '| ___@a |\n'.repeat(count)],
    ])('is written without reading the document again for each field: %s', (_, source) => {
        const start = performance.now()
        const html = generateFormHTML(source)
        expect(performance.now() - start).toBeLessThan(6000)
        expect(html).not.toContain('FORMDOWN_FIELD_')
    }, 60_000)

    test('puts each field and group where it was written', () => {
        const html = generateFormHTML('## [One]\n@a: [text]\n\nthen ___@b and ___@c\n\n## [Two]\n@d: [text]')
        const order = [...html.matchAll(/data-group="([^"]+)"|name="([^"]+)"|<\/fieldset>|data-field-name="([^"]+)"/g)]
            .map(m => m[1] ?? m[2] ?? m[3] ?? 'end')
        expect(order.filter((name, i) => name !== order[i - 1])).toEqual(
            ['formdown-group-one', 'a', 'b', 'c', 'end', 'formdown-group-two', 'd', 'end'])
    })
})
