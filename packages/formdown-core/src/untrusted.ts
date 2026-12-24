import type { Field, FormDeclaration } from './types.js'

/** Attributes that hold an address the browser opens or loads. */
const ADDRESSES = new Set(['action', 'formaction', 'href', 'src'])

/** Layout attributes, written into a `style` as the value of one property. */
const isLayout = (key: string) => key.startsWith('--') || ['width', 'span', 'label-width', 'columns', 'gap'].includes(key)

/**
 * Whether an address runs a script or carries its own document. A browser drops control characters and leading spaces
 * before it reads the scheme, and an address in markup may spell the scheme with character references, so both are seen
 * through: a reference before the path is taken as hiding one.
 */
export function isScriptable(address: string): boolean {
    const read = address.replace(/[\u0000-\u0020]+/g, '')
    return /^(?:javascript|vbscript|data):/i.test(read) || /^[^/?]*&(?:#|colon;|tab;|newline;)/i.test(read)
}

function inert<T>(attributes: Record<string, T>): Record<string, T> {
    return Object.fromEntries(Object.entries(attributes).filter(([name, value]) => {
        const key = name.toLowerCase()
        if (key.startsWith('on') || key === 'style' || key === 'srcdoc') return false
        if (ADDRESSES.has(key)) return !isScriptable(String(value))
        if (isLayout(key)) return !/[;{}]/.test(String(value))
        return true
    }))
}

/** A field someone else wrote, without the attributes that run a script or style the page beyond their own property. */
export function inertField(field: Field): Field {
    return field.attributes ? { ...field, attributes: inert(field.attributes) } : field
}

/** The same for a form declaration. */
export function inertForm(form: FormDeclaration): FormDeclaration {
    return { ...form, attributes: inert(form.attributes) }
}
