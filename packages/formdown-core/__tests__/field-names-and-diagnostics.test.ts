import { parseFormdown } from '../src/index'

const names = (src: string) => parseFormdown(src).forms.map(f => f.name)
const codes = (src: string) => parseFormdown(src).diagnostics!.map(d => d.code)

describe('Field names', () => {
    describe('Unicode letters are valid name characters', () => {
        it.each([
            ['inline', '증상: ___@증상', ['증상']],
            ['inline with attributes', '심각도: ___@심각도[select options="낮음,높음"]', ['심각도']],
            ['inline with label', '___@증상(증상 설명)', ['증상']],
            ['block', '@증상: [text]', ['증상']],
            ['block with label', '@증상(증상): [textarea]', ['증상']],
            ['block shorthand', '@이메일*: @[]', ['이메일']],
            ['mixed scripts and digits', '___@ｆｉｅｌｄ_2 ___@naïve ___@名前', ['ｆｉｅｌｄ_2', 'naïve', '名前']]
        ])('%s', (_label, src, expected) => {
            expect(names(src)).toEqual(expected)
        })

        it('keeps the name as the default label when it is not ASCII', () => {
            const [field] = parseFormdown('___@증상').forms
            expect(field.label).toBe('증상')
        })

        it('still formats ASCII names into labels', () => {
            const [field] = parseFormdown('___@first_name').forms
            expect(field.label).toBe('First Name')
        })

        it('turns underscores into spaces in any script', () => {
            const [field] = parseFormdown('@재현_절차: [textarea]').forms
            expect(field.label).toBe('재현 절차')
        })

        it('capitalizes letters that have case, whatever the script', () => {
            const [field] = parseFormdown('___@naïve').forms
            expect(field.label).toBe('Naïve')
        })
    })

    describe('a label holding parentheses of its own, as form labels do', () => {
        it.each([
            ['block', '@주소(주소(소재지)): [text]', '주소(소재지)'],
            ['block shorthand', '@생년월일(Date of birth (MM/DD)): d[]', 'Date of birth (MM/DD)'],
            ['shorthand, label first and required', '@성명(성명(법인ㆍ단체명))*: [text]', '성명(법인ㆍ단체명)'],
            ['relation', '@업소(업소(상호)) -> food-business: [select]', '업소(상호)'],
            ['inline', '신청인: ___@신청인(신청인(대표))', '신청인(대표)'],
        ])('%s', (_kind, src, label) => {
            const result = parseFormdown(src)
            expect(result.forms.map(f => f.label)).toEqual([label])
            expect(result.diagnostics).toEqual([])
        })

        it('ends the label at its own closing parenthesis, not at one later in the line', () => {
            const [field] = parseFormdown('이름: ___@이름(성명) 을 적으세요 (필수)').forms
            expect(field.label).toBe('성명')
        })

        it('reads a field written without brackets the same way', () => {
            const result = parseFormdown('@주소(주소(소재지)): text')
            expect(result.diagnostics!.map(d => d.fix)).toEqual(['@주소(주소(소재지)): [text]'])
        })
    })

    describe('duplicate names', () => {
        it('keeps both inline occurrences and reports the duplicate', () => {
            const result = parseFormdown('___@a and ___@a')
            expect(result.forms.map(f => f.name)).toEqual(['a', 'a'])
            expect(result.diagnostics!.map(d => d.code)).toEqual(['duplicate-field-name'])
        })

        it('reports a duplicate across block and inline fields', () => {
            expect(codes('@a: [text]\n\nsee ___@a')).toEqual(['duplicate-field-name'])
        })

        it('names the field and points at each later occurrence', () => {
            const source = '@a: [text]\n\nsee ___@a and\n@b: [text]\n@b: [select options="x,y"]'
            const duplicates = parseFormdown(source).diagnostics!.filter(d => d.code === 'duplicate-field-name')
            expect(duplicates.map(d => d.field)).toEqual(['a', 'b'])
            expect(duplicates.map(d => d.span)).toEqual([
                { start: 16, end: 21, line: 3, column: 5 },
                { start: 37, end: 63, line: 5, column: 1 },
            ])
            expect(source.slice(duplicates[0].span!.start, duplicates[0].span!.end)).toBe('___@a')
        })
    })
})

describe('Diagnostics', () => {
    it('is always present, empty for a clean document', () => {
        expect(parseFormdown('Name: ___@name').diagnostics).toEqual([])
    })

    it('reports a block field whose name starts with a digit', () => {
        const result = parseFormdown('@1st: [text]')
        expect(result.forms).toEqual([])
        expect(result.diagnostics).toEqual([
            expect.objectContaining({ code: 'invalid-field-name', severity: 'error' })
        ])
    })

    it('reports unterminated attribute brackets on an inline field', () => {
        expect(codes('___@a[text value="x"')).toEqual(['unterminated-attributes'])
    })

    it('points at the offending line and column', () => {
        const [diagnostic] = parseFormdown('first line\n  @1st: [text]').diagnostics!
        expect(diagnostic.span).toEqual(expect.objectContaining({ line: 2, column: 3 }))
    })
})

describe('a line that looks like a field but is not read as one', () => {
    it('is reported instead of becoming text without a word', () => {
        const parsed = parseFormdown('@browser: r{Chrome,Firefox,*}[]')
        expect(parsed.forms).toEqual([])
        const [d] = parsed.diagnostics!
        expect(d).toMatchObject({ code: 'unrecognized-field', severity: 'warning', field: 'browser' })
        expect(d.message).toContain('@browser{…}: r[]')
        expect(d.span).toMatchObject({ line: 1, column: 1 })
        expect(d.fix).toBe('@browser{Chrome,Firefox,*}: r[]')
        expect(parseFormdown(d.fix!).forms.map(f => [f.name, f.type])).toEqual([['browser', 'radio']])
    })

    it('names what was not read without the braces hint when there are none', () => {
        const [d] = parseFormdown('@size: zz[]').diagnostics!
        expect(d).toMatchObject({ code: 'unrecognized-field', field: 'size' })
        expect(d.message).not.toContain('braces')
        expect(d.fix).toBeUndefined() // nothing the parser can tell it was meant to be
    })

    it('names a field written without its brackets, and how to write it', () => {
        const parsed = parseFormdown('@due: date\n@kind(Kind)*: select options="a,b"\n@notes: textarea rows=5')
        expect(parsed.forms).toEqual([])
        expect(parsed.diagnostics!.map(d => [d.code, d.severity, d.field, d.span?.line])).toEqual([
            ['unrecognized-field', 'warning', 'due', 1],
            ['unrecognized-field', 'warning', 'kind', 2],
            ['unrecognized-field', 'warning', 'notes', 3],
        ])
        const fixes = ['@due: [date]', '@kind(Kind)*: [select options="a,b"]', '@notes: [textarea rows=5]']
        expect(parsed.diagnostics!.map(d => d.fix)).toEqual(fixes)
        expect(parsed.diagnostics!.map(d => d.message.slice(d.message.indexOf('brackets: ') + 10))).toEqual(fixes)
    })

    it('gives a fix that, put in place of the span, makes the field', () => {
        const source = '# Visit\n\n  @due: date\n'
        const [d] = parseFormdown(source).diagnostics!
        const fixed = source.slice(0, d.span!.start) + d.fix + source.slice(d.span!.end)
        expect(fixed).toBe('# Visit\n\n  @due: [date]\n')
        expect(parseFormdown(fixed).forms.map(f => [f.name, f.type])).toEqual([['due', 'date']])
        expect(parseFormdown(fixed).diagnostics).toEqual([])
    })

    it('does not take a line of text starting with a name for a field without brackets', () => {
        expect(codes('@kim: text me later\n@team: the date is fixed\n@note: textbook')).toEqual([])
    })

    it('is not said of fields that are read, or of lines with another problem', () => {
        expect(codes('@browser{Chrome,Firefox,*}: r[]\n@plan: [radio options="a,b"]\n@kind*: s[options="a"]')).toEqual([])
        expect(codes('@1st: [text]')).toEqual(['invalid-field-name'])
        expect(codes('@open: [text placeholder="x"')).not.toContain('unrecognized-field')
    })
})

describe('text after the brackets of a block field', () => {
    it('is reported when the lines of a form were joined into one, and the fix separates them', () => {
        const source = '@name*: [] @email*: @[] @submit: [submit]'
        const parsed = parseFormdown(source)
        expect(parsed.forms.map(f => f.name)).toEqual(['name'])
        const [d] = parsed.diagnostics!
        expect(d).toMatchObject({ code: 'text-after-field', severity: 'warning', field: 'name' })
        expect(source.slice(d.span!.start, d.span!.end)).toBe('@email*: @[] @submit: [submit]')
        const once = source.slice(0, d.span!.start) + d.fix + source.slice(d.span!.end)
        const [next] = parseFormdown(once).diagnostics!
        const twice = once.slice(0, next.span!.start) + next.fix + once.slice(next.span!.end)
        expect(parseFormdown(twice).forms.map(f => f.name)).toEqual(['name', 'email', 'submit'])
        expect(parseFormdown(twice).diagnostics).toEqual([])
    })

    it('is reported for a caption, which belongs in the label', () => {
        const source = 'Intro\r\n  @terms: [checkbox required] I agree  \r\n'
        const [d] = parseFormdown(source).diagnostics!
        expect(d).toMatchObject({ code: 'text-after-field', field: 'terms' })
        expect(source.slice(d.span!.start, d.span!.end)).toBe('I agree')
        expect(d.message).toContain('@terms(')
        expect(d.fix).toBeUndefined()
    })

    it('is not reported for a note or for nothing', () => {
        for (const line of ['@a: []', '@a: []   ', '@a: [text] // a note', '@a*: []  # a note', '@a: [text data-x="] b"]']) {
            expect(parseFormdown(line).diagnostics).toEqual([])
        }
    })
})
