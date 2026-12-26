import { FormManager } from '../src/index'

/** A default written on a field (`value="…"`, `checked`) is the field's value until it is changed. */
const data = (content: string) => {
    const manager = new FormManager()
    manager.parse(content)
    return manager.getData()
}

test.each([
    ['@f: [text value="Ann"]', 'Ann'],
    ['@f: [textarea value="Two words"]', 'Two words'],
    ['@f: [number value="0.50"]', '0.50'],
    ['@f: [hidden value="x1"]', 'x1'],
    ['@f{a,b}: [radio value="b"]', 'b'],
    ['@f{a,b}: [select value="b"]', 'b'],
    ['@f{a,b,c}: [checkbox value="a, c"]', ['a', 'c']],
    ['@f: [checkbox value="true"]', 'true'],
    ['@f: [checkbox value="false"]', 'false'],
    ['@f: [checkbox checked]', true],
])('%s holds it', (content, value) => {
    expect(data(content)).toEqual({ f: value })
})

test.each(['@f: [text]', '@f: [checkbox]', '@[submit "Approve" name="f" value="yes"]'])('%s holds none', (content) => {
    expect(data(content)).toEqual({})
})

test('reset returns to it', () => {
    const manager = new FormManager()
    manager.parse('@f: [text value="Ann"]')
    manager.setFieldValue('f', 'Bo')
    manager.reset()
    expect(manager.getData()).toEqual({ f: 'Ann' })
})
