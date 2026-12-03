import { generateFormHTML, FormManager, defaultWords } from '../src/index'
import { words as ko } from '../src/words/ko'

describe('the words a generated form shows of its own', () => {
    const select = '@country{USA,Canada,*}: s[]'
    const radio = '@size{S,M,*}: r[]'

    it('are English when none are given', () => {
        const html = generateFormHTML(select + '\n' + radio + '\n@send: submit[]')
        expect(html).toContain('>Other (please specify)</option>')
        expect(html).toContain('placeholder="Please specify..."')
        expect(html).toContain('<span>Other:</span>')
        expect(defaultWords.other).toBe('Other')
    })

    it('are the ones given, for every field that shows them', () => {
        const html = generateFormHTML(select + '\n' + radio + '\n@skills{JS,*}: c[]', { words: ko })
        expect(html).toContain('>기타 (직접 입력)</option>')
        expect(html.match(/<span>기타:<\/span>/g)).toHaveLength(2)
        expect(html.match(/placeholder="직접 입력"/g)).toHaveLength(3)
        expect(html).not.toMatch(/please specify|Please specify|>Other/)
    })

    it('leave a field its own other-label, and keep a word left out as it was', () => {
        const html = generateFormHTML('@country{USA,*(나라 이름)}: s[]\n@size{S,*}: r[]', { words: { other: '그 밖에' } })
        expect(html).toContain('>나라 이름 (please specify)</option>')
        expect(html).toContain('<span>그 밖에:</span>')
    })

    it('are escaped as text', () => {
        const html = generateFormHTML(radio, { words: { other: '<b>x</b>' } })
        expect(html).toContain('<span>&lt;b&gt;x&lt;/b&gt;:</span>')
    })

    it('go through a form manager to the form it renders, per manager and per render', () => {
        const manager = new FormManager({ words: ko })
        manager.parse(radio)
        expect(manager.render()).toContain('<span>기타:</span>')
        expect(manager.render({ words: { other: 'Other one' } })).toContain('<span>Other one:</span>')
    })
})
