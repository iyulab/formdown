/** Holds the Formdown column of docs/COMPARISON.md to what `validateForm` answers. */
import { readFileSync } from 'fs'
import { join } from 'path'
import { getSchema, parseFormdown, validateForm } from '../src/index'

const docs = join(__dirname, '../../../docs')
const read = (file: string) => readFileSync(join(docs, file), 'utf8').replace(/\r\n/g, '\n')
const form = read('comparison/formdown.fd')
const page = read('COMPARISON.md')
const submissions: { name: string; change: Record<string, unknown>; errors: string[] }[] = JSON.parse(read('comparison/submissions.json'))
const complete = {
    requester: 'Ann', department: 'Sales', item: 'Lamp', quantity: 3, unit_price: 1000, amount: 3000,
    budget: 'Planned', needed_by: '2026-12-31',
}

describe('the comparison page', () => {
    it('shows the form that was measured, at the length it says', () => {
        expect(page).toContain('```formdown\n' + form + '```')
        expect(page).toContain(`| ${form.length} |`)
        expect(parseFormdown(form).diagnostics ?? []).toEqual([])
    })

    it.each(submissions)('Formdown on: $name', ({ change, errors }) => {
        const result = validateForm({ ...complete, ...change }, getSchema(form))
        expect(result.errors.map((error) => error.field)).toEqual(errors)
    })

    it('has a row for every submission, with the same answer', () => {
        const rows = page.split('## Checking a submission')[1].split('\n').filter((line) => /^\| (?!Submission)/.test(line))
        expect(rows).toHaveLength(submissions.length)
        const refused = (row: string) => row.split('|')[2].includes('refuses')
        expect(rows.filter(refused)).toHaveLength(submissions.filter(({ errors }) => errors.length > 0).length)
    })
})
