/**
 * Shared lexical grammar for Formdown source.
 *
 * Every pattern that recognises a field name is assembled from NAME so that the
 * inline, block and shorthand forms agree on what a name is. Patterns built here
 * use the `u` flag, which is required for Unicode property escapes.
 */

import type { ConditionalAttributes } from './types.js'

/** A field name: a Unicode letter or underscore, then letters, digits or underscores. */
export const NAME = String.raw`(?!__proto__(?![\p{L}\p{N}_]))[\p{L}_][\p{L}\p{N}_]*`

/**
 * What a relation names (`-> Target`): the host's own identifier for a kind of record, so wider than a field
 * name — it may start with a digit and hold `-` and `.` inside, as slugs and ids do (`customer-v2`, `crm.contact`).
 */
export const TARGET = String.raw`[\p{L}\p{N}_](?:[\p{L}\p{N}_.-]*[\p{L}\p{N}_])?`

/**
 * A field's label in parentheses after its name, `(Label)`. Form labels often hold parentheses of their own
 * (`주소(소재지)`, `Date (MM/DD)`), so one level of balanced parentheses inside is part of the label. The capture
 * group holds the text between the outer parentheses.
 */
export const LABEL = String.raw`\(((?:[^()]|\([^()]*\))+)\)`

/** As {@link LABEL} without capturing, for patterns that only recognise a field; it may be empty, `()`. */
export const LABEL_SPAN = String.raw`\((?:[^()]|\([^()]*\))*\)`

const FULL_NAME = new RegExp(`^${NAME}$`, 'u')

/** The conditional attributes, each with where its condition is kept on the field. */
export const CONDITIONAL_ATTRIBUTES: Readonly<Record<string, keyof ConditionalAttributes>> = {
    'visible-if': 'visibleIf',
    'hidden-if': 'hiddenIf',
    'enabled-if': 'enabledIf',
    'disabled-if': 'disabledIf',
    'required-if': 'requiredIf',
}

const capitalize = (word: string) => word && word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()

/**
 * The label a field gets when none is written: `first_name` and `firstName` → `First Name`,
 * `email` → `Email`.
 */
export function defaultLabel(name: string): string {
    if (name.includes('_')) return name.split('_').map(capitalize).join(' ')
    if (/[a-z][A-Z]/.test(name)) return name.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ').map(capitalize).join(' ')
    return capitalize(name)
}

/**
 * Whether an attribute's name can be written into HTML: what HTML allows, without the `<` it reads as a mistake. A custom
 * property (`--tone`) is written into a style, so it is letters, digits, `-` and `_`.
 */
export function isAttributeName(name: string): boolean {
    return name.startsWith('--')
        ? /^--[\p{L}\p{N}_-]+$/u.test(name)
        : /^[^\s"'<>/=\u0000-\u001F\u007F-\u009F]+$/.test(name)
}

/** Whether `object` itself has `name` — not one every object inherits, such as `constructor`. */
export function hasOwn(object: object, name: string): boolean {
    return Object.prototype.hasOwnProperty.call(object, name)
}

/** The value `data` itself holds under `name`. */
export function ownValue(data: Record<string, unknown>, name: string): unknown {
    return hasOwn(data, name) ? data[name] : undefined
}

/** True when `name` is a valid field name. */
export function isValidName(name: string): boolean {
    return FULL_NAME.test(name)
}

/**
 * An attribute list in brackets, `[type key="value" key='value' key=value flag]`.
 * Quoted values may contain `]` and escaped quotes (`\"`, `\'`, `\\`).
 * The capture group holds the text between the brackets.
 */
export const ATTRIBUTES = String.raw`\[((?:[^\]"'\\]|\\.|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')*)\]`

export interface AttributeToken {
    key: string
    /** The value with quotes removed and escapes resolved; undefined for a bare key. */
    value?: string
    quoted: boolean
    /** Where the token is in the text given: from its key to the end of its value. */
    start: number
    end: number
}

/**
 * Split the text inside attribute brackets into tokens. The text must already be
 * known to be well formed (it matched ATTRIBUTES).
 */
export function tokenizeAttributes(text: string): AttributeToken[] {
    const tokens: AttributeToken[] = []
    let i = 0
    while (i < text.length) {
        while (i < text.length && /\s/.test(text[i])) i++
        if (i >= text.length) break

        const start = i
        let key = ''
        while (i < text.length && !/[\s="']/.test(text[i])) key += text[i++]
        if (!key) { i++; continue }

        if (text[i] !== '=') {
            tokens.push({ key, quoted: false, start, end: i })
            continue
        }
        i++ // '='

        const quote = text[i]
        if (quote === '"' || quote === "'") {
            let value = ''
            i++
            while (i < text.length && text[i] !== quote) {
                if (text[i] === '\\' && i + 1 < text.length) {
                    const next = text[i + 1]
                    value += next === quote || next === '\\' ? next : text[i] + next
                    i += 2
                } else {
                    value += text[i++]
                }
            }
            i = Math.min(i + 1, text.length) // closing quote
            tokens.push({ key, value, quoted: true, start, end: i })
        } else {
            let value = ''
            while (i < text.length && !/\s/.test(text[i])) value += text[i++]
            tokens.push({ key, value, quoted: false, start, end: i })
        }
    }
    return tokens
}

/** Interpret a token's value: quoted values stay strings; bare ones may be numbers or booleans. */
export function attributeValue(token: AttributeToken): unknown {
    if (token.value === undefined) return true
    if (token.quoted) return token.value
    if (/^-?\d+$/.test(token.value)) return parseInt(token.value, 10)
    if (/^-?\d*\.\d+$/.test(token.value)) return parseFloat(token.value)
    if (token.value === 'true') return true
    if (token.value === 'false') return false
    return token.value
}

/** Write a string as a double-quoted attribute value that tokenizeAttributes reads back unchanged. */
export function quoteAttributeValue(value: string): string {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

/**
 * Scan attribute brackets starting at `open` (the index of `[`). Returns the index
 * just past the closing `]`, or the reason the brackets do not close on this text.
 */
export function scanAttributes(text: string, open: number): { end: number } | { error: 'unterminated-attributes' | 'unterminated-quoted-value' } {
    let quote: string | null = null
    for (let i = open + 1; i < text.length; i++) {
        const c = text[i]
        if (c === '\\') { i++; continue }
        if (quote) {
            if (c === quote) quote = null
        } else if (c === '"' || c === "'") {
            quote = c
        } else if (c === ']') {
            return { end: i + 1 }
        }
    }
    return { error: quote ? 'unterminated-quoted-value' : 'unterminated-attributes' }
}

/** Build a Unicode-aware RegExp from a pattern source that may reference NAME. */
export function pattern(source: string, flags = ''): RegExp {
    return new RegExp(source, flags.includes('u') ? flags : flags + 'u')
}
