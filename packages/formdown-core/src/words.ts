/**
 * The words a generated form shows of its own — not the author's: for a field that takes a value it does not offer.
 * Give some or all of them for a form in another language (`generateFormHTML(…, { words })`, `FormManager`'s `words`,
 * `<formdown-ui>`'s `words`); a word left out keeps its English one, and a field's own `other-label` still wins for
 * `other`. `@formdown/core/words/ko` holds Korean ones.
 */
export interface FormWords {
    /** The option, radio or checkbox for a value the field does not offer, when the field names it no `other-label`. */
    other: string
    /** A select's option for it — `{label}` is the field's `other-label`, or `other`. */
    otherOption: string
    /** What the box that takes that value says while it is empty. */
    otherPlaceholder: string
}

export const defaultWords: FormWords = {
    other: 'Other',
    otherOption: '{label} (please specify)',
    otherPlaceholder: 'Please specify...',
}
