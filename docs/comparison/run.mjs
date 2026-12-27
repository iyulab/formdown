/**
 * Checks the same submissions with each tool, without a page, as a server would. In an empty folder:
 *
 *   npm install @formdown/core ajv ajv-formats survey-core @formio/core
 *   cp <this folder>/* . && node run.mjs
 */
import { readFileSync } from 'node:fs'
import { computedData, getSchema, validateForm } from '@formdown/core'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { Model } from 'survey-core'
import formio from '@formio/core'

const text = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const json = (file) => JSON.parse(text(file))
const complete = {
    requester: 'Ann', department: 'Sales', item: 'Lamp', quantity: 3, unit_price: 1000, amount: 3000,
    budget: 'Planned', needed_by: '2026-12-31',
}

const ajv = new Ajv.default({ allErrors: true })
addFormats.default(ajv)
const jsonSchema = ajv.compile(json('jsonforms.schema.json'))
const schema = getSchema(text('formdown.fd'))

const tools = {
    Formdown: (sent) => {
        const data = computedData(sent, schema)
        return { refused: !validateForm(data, schema, { offeredOnly: true }).isValid, amount: data.amount }
    },
    'JSON Forms': (data) => ({ refused: !jsonSchema(data), amount: data.amount }),
    SurveyJS: (data) => {
        const model = new Model(json('surveyjs.json'))
        model.data = data
        return { refused: !model.validate(false), amount: model.data.amount }
    },
    'Form.io': async (data) => {
        const form = json('formio.json')
        const context = { form, submission: { data }, data, components: form.components, scope: {}, config: { server: true } }
        for (const processors of [formio.ProcessTargets.submission, formio.ProcessTargets.evaluator]) {
            context.processors = processors
            await formio.process(context)
        }
        return { refused: context.scope.errors.length > 0, amount: context.data.amount }
    },
}

for (const { name, change } of json('submissions.json')) {
    const row = {}
    for (const [tool, check] of Object.entries(tools)) {
        const { refused, amount } = await check({ ...complete, ...change })
        row[tool] = `${refused ? 'refuses' : 'accepts'}, amount ${amount}`
    }
    console.log(name, row)
}
