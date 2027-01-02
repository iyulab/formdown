import { conditionHolds, conditionState, conditionStates, FormManager, getSchema, parseFormdown, validateForm } from '../src/index'

describe('conditionHolds', () => {
    it('compares text exactly, and finds a value in a list', () => {
        const is = (value: unknown) => conditionHolds({ field: 'type', operator: '=', value: 'Business' }, { type: value })
        expect([is('Business'), is('business'), is(''), is(undefined), is(['Web', 'Business']), is(['Web'])]).toEqual([
            true, false, false, false, true, false,
        ])
        expect(conditionHolds({ field: 'type', operator: '!=', value: 'Business' }, { type: 'Individual' })).toBe(true)
        expect(conditionHolds({ field: 'type', operator: '!=', value: 'Business' }, {})).toBe(true)
    })

    it('counts true, non-empty text and a non-empty list as set', () => {
        const set = (value: unknown) => conditionHolds({ field: 'x', operator: 'truthy' }, { x: value })
        expect([true, 'true', 'yes', ['a'], false, 'false', '', '  ', [], undefined, null].map(set)).toEqual([
            true, true, true, true, false, false, false, false, false, false, false,
        ])
        expect(conditionHolds({ field: 'x', operator: 'falsy' }, { x: false })).toBe(true)
    })
})

describe('conditionState', () => {
    it('leaves a field without conditions visible, enabled and not required by them', () => {
        expect(conditionState(undefined, {})).toEqual({ visible: true, enabled: true, required: false })
    })

    it('combines visible-if with hidden-if, and enabled-if with disabled-if', () => {
        const conditions = {
            visibleIf: { field: 'a', operator: 'truthy' as const },
            hiddenIf: { field: 'b', operator: 'truthy' as const },
            disabledIf: { field: 'c', operator: 'truthy' as const },
        }
        expect(conditionState(conditions, { a: true }).visible).toBe(true)
        expect(conditionState(conditions, { a: true, b: true }).visible).toBe(false)
        expect(conditionState(conditions, {}).visible).toBe(false)
        expect(conditionState(conditions, { c: 'on' }).enabled).toBe(false)
    })

    it('requires a field only while it can be filled in', () => {
        const conditions = { requiredIf: { field: 'coupon', operator: 'truthy' as const }, visibleIf: { field: 'coupon', operator: 'truthy' as const } }
        expect(conditionState(conditions, { coupon: true }).required).toBe(true)
        expect(conditionState(conditions, {}).required).toBe(false)
    })
})

describe('Conditions on fields named in any script', () => {
    it('are parsed from the source', () => {
        const [, company] = parseFormdown('@구분{개인,법인}: r[]\n@회사명: [text visible-if="구분=법인" required-if="구분=법인"]').forms
        expect(company.conditions).toEqual({
            visibleIf: { field: '구분', operator: '=', value: '법인' },
            requiredIf: { field: '구분', operator: '=', value: '법인' },
        })
        expect(parseFormdown('@동의: c[]\n@사유: [textarea visible-if="!동의"]').forms[1].conditions?.visibleIf).toEqual({
            field: '동의',
            operator: 'falsy',
        })
    })
})

describe('validateForm with conditions', () => {
    const schema = getSchema('@구분{개인,법인}: r[]\n@회사명: [text visible-if="구분=법인" required-if="구분=법인"]\n@이름*: []')

    it('asks for a field its required-if makes required', () => {
        expect(validateForm({ 구분: '법인', 이름: '김' }, schema).errors.map((e) => e.field)).toEqual(['회사명'])
        expect(validateForm({ 구분: '법인', 이름: '김', 회사명: '주식회사' }, schema).isValid).toBe(true)
    })

    it('does not ask for a field its conditions hide', () => {
        expect(validateForm({ 구분: '개인', 이름: '김' }, schema).isValid).toBe(true)
        expect(validateForm({ 구분: '개인' }, schema).errors.map((e) => e.field)).toEqual(['이름'])
    })
})

describe('conditionStates', () => {
    const content = '@구분{개인,법인}: r[]\n@회사명: [text visible-if="구분=법인"]\n@메모: [text disabled-if="구분=개인"]'

    it('says how every field stands for the data, so a hidden field is told from a blank one', () => {
        const states = conditionStates(getSchema(content), { 구분: '개인', 회사명: '주식회사' })
        expect(Object.keys(states)).toEqual(['구분', '회사명', '메모'])
        expect(states.구분).toEqual({ visible: true, enabled: true, required: false })
        // 회사명 still holds the value written before 구분 changed — hidden now, so not an answer.
        expect(states.회사명.visible).toBe(false)
        expect(states.메모.enabled).toBe(false)
        expect(conditionStates(getSchema(content), { 구분: '법인' }).회사명.visible).toBe(true)
    })

    it('is what a form manager says beside its data', () => {
        const form = new FormManager()
        form.parse(content)
        form.updateData({ 구분: '법인', 회사명: '주식회사' })
        expect(form.getConditionStates().회사명.visible).toBe(true)
        form.setFieldValue('구분', '개인')
        expect(form.getData().회사명).toBe('주식회사')
        expect(form.getConditionStates().회사명.visible).toBe(false)
    })
})

describe('A condition giving several values', () => {
    const shown = (value: unknown, condition = 'visible-if="status=1,2"') =>
        conditionStates(getSchema(`@status: [text]\n@x: [text ${condition}]`), { status: value }).x.visible

    it('holds for any of them with =, and for none of them with !=', () => {
        expect(['1', '2', '3', '', undefined, ['3', '2'], ['3']].map((v) => shown(v))).toEqual([true, true, false, false, false, true, false])
        expect(['1', '2', '3', undefined].map((v) => shown(v, 'visible-if="status!=1, 2"'))).toEqual([false, false, true, true])
    })

    it('keeps a value with a comma in it, escaped or written whole', () => {
        expect(shown('a,b', 'visible-if="status=a\\,b"')).toBe(true)
        expect(shown('a', 'visible-if="status=a\\,b"')).toBe(false)
        expect(shown('1,2')).toBe(true)
    })
})

describe('conditionStates over a whole form', () => {
    const visible = (source: string, data: Record<string, unknown>) =>
        Object.entries(conditionStates(getSchema(source), data)).filter(([, s]) => s.visible).map(([name]) => name)

    const chain = '@c: [text visible-if="b"]\n@b: [text visible-if="a=yes"]\n@a: [text]\n@d: [text hidden-if="b"]\n@e: [text required-if="b"]'

    it('reads a hidden field as blank, in whatever order the fields are written', () => {
        expect(visible(chain, { a: 'yes', b: 'kept', c: 'kept' })).toEqual(['c', 'b', 'a', 'e'])
        expect(visible(chain, { a: 'no', b: 'kept', c: 'kept' })).toEqual(['a', 'd', 'e'])
        const required = (a: string) => conditionStates(getSchema(chain), { a, b: 'kept' }).e.required
        expect([required('yes'), required('no')]).toEqual([true, false])
    })

    it('leaves the data as it was, and reads a disabled field as it is', () => {
        const data = { a: 'no', b: 'kept' }
        conditionStates(getSchema(chain), data)
        expect(data).toEqual({ a: 'no', b: 'kept' })
        expect(visible('@a: [text]\n@b: [text enabled-if="a"]\n@c: [text visible-if="b"]', { b: 'kept' })).toEqual(['a', 'b', 'c'])
    })

    it('reads fields that hide each other as they are, and what follows from the result', () => {
        const circle = '@a: [text visible-if="b"]\n@b: [text hidden-if="a"]\n@c: [text visible-if="b"]'
        expect(visible(circle, { a: '1', b: '1', c: '1' })).toEqual(['a'])
        expect(visible('@a: [text hidden-if="a=x"]', { a: 'x' })).toEqual([])
    })

    it('validates by the same rule', () => {
        const schema = getSchema('@a: [text]\n@b: [text visible-if="a"]\n@c: [text visible-if="b" required]')
        expect(validateForm({ b: 'kept' }, schema).isValid).toBe(true)
        expect(validateForm({ a: '1', b: 'kept' }, schema).errors.map((e) => e.field)).toEqual(['c'])
    })

    it('settles a very long chain in one pass', () => {
        const count = 20_000
        const schema = Object.fromEntries(Array.from({ length: count }, (_, i) => [`f${i}`, {
            conditions: i < count - 1 ? { visibleIf: { field: `f${i + 1}`, operator: 'truthy' as const } } : undefined,
        }]))
        const data = Object.fromEntries(Object.keys(schema).map((name) => [name, '1']))
        const start = performance.now()
        expect(Object.values(conditionStates(schema, data)).every((s) => s.visible)).toBe(true)
        delete data[`f${count - 1}`]
        expect(Object.values(conditionStates(schema, data)).filter((s) => s.visible)).toHaveLength(1)
        expect(performance.now() - start).toBeLessThan(3000)
    })
})
