import { computedData, getSchema, unofferedValues, validateForm } from '../src/index'
import { messages } from '../src/messages/ko'

const errors = (source: string, data: Record<string, unknown>, options = { offeredOnly: true }) =>
    validateForm(data, getSchema(source), options).errors

describe('validateForm with offeredOnly', () => {
    it('refuses a value a choice field does not offer', () => {
        expect(errors('@a: [select options="x,y"]', { a: 'z' })).toEqual([{ field: 'a', message: 'Please choose one of the offered options' }])
        expect(errors('@a: [radio options="x,y"]', { a: 'z' })).toHaveLength(1)
        expect(errors('@a: [checkbox options="x,y"]', { a: ['x', 'z'] })).toHaveLength(1)
    })

    it('compares values, not the labels shown for them', () => {
        expect(errors('@a: [select options="k=Kim,l=Lee"]', { a: 'k' })).toEqual([])
        expect(errors('@a: [select options="k=Kim,l=Lee"]', { a: 'Kim' })).toHaveLength(1)
        expect(errors('@a: [radio options="1,2"]', { a: 1 })).toEqual([])
    })

    it('says nothing of no answer, an "other" choice, a hidden field or a field without choices', () => {
        expect(errors('@a: [select options="x,y"]', { a: '' })).toEqual([])
        expect(errors('@a: [select options="x,y,*"]', { a: 'z' })).toEqual([])
        expect(errors('@b: [text]\n@a: [select options="x,y" visible-if="b=1"]', { a: 'z', b: '2' })).toEqual([])
        expect(errors('@a: [checkbox]', { a: true })).toEqual([])
        expect(errors('@a: [text]', { a: 'z' })).toEqual([])
    })

    it('is off unless asked for, and says the host\'s sentence', () => {
        expect(validateForm({ a: 'z' }, getSchema('@a: [select options="x,y"]')).isValid).toBe(true)
        expect(validateForm({ a: 'z' }, getSchema('@a: [select options="x,y"]'), { offeredOnly: true, messages }).errors[0].message).toBe(messages.option)
    })

    it('names the values', () => {
        expect(unofferedValues(['x', 'z'], { options: [{ value: 'x' }] })).toEqual(['z'])
    })
})

describe('computedData', () => {
    const schema = getSchema('@n: [number]\n@price: [number]\n@sum: [number compute="n * price"]\n@tax: [number compute="sum / 10"]')

    it('works the computed fields out, whatever was sent, one from another', () => {
        const sent = { n: '3', price: 1000, sum: 1, tax: 1, note: 'kept' }
        expect(computedData(sent, schema)).toEqual({ n: '3', price: 1000, sum: 3000, tax: 300, note: 'kept' })
        expect(sent.sum).toBe(1)
    })

    it('leaves out one that has no value', () => {
        expect(computedData({ n: 3, sum: 99, tax: 9 }, schema)).toEqual({ n: 3 })
    })
})
