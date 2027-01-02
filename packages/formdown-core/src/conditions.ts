import { ownValue } from './grammar.js'
import { splitList } from './options.js'
import type { ConditionalAttributes, FieldCondition } from './types.js'

/** How a field's conditions leave it for the form's current values. */
export interface ConditionState {
    /** `visible-if` holds (or there is none) and `hidden-if` does not. */
    visible: boolean
    /** `enabled-if` holds (or there is none) and `disabled-if` does not. */
    enabled: boolean
    /** `required-if` holds. A field that is hidden or disabled cannot be filled in, and is never required. */
    required: boolean
}

/**
 * Whether a value counts as set: `true` or "true", non-empty text, a non-empty list. `false`, "false",
 * empty text, an empty list and a missing value do not.
 */
function isSet(value: unknown): boolean {
    if (value === undefined || value === null || value === false) return false
    if (Array.isArray(value)) return value.length > 0
    const text = String(value).trim()
    return text !== '' && text.toLowerCase() !== 'false'
}

/** Whether `text` is the value a condition gives, or one of the values it gives with commas. */
function names(condition: FieldCondition, text: string): boolean {
    const written = condition.value ?? ''
    return text === written || (/[,\\]/.test(written) && splitList(written).includes(text))
}

/**
 * Whether `condition` holds for `data`. `=` compares text exactly — a list (a checkbox group) holds it when
 * one of its values is it; `!=` is its negation; `truthy`/`falsy` ask whether the field is set. A condition may
 * give several values with commas (`status=1,2`): `=` holds for any of them, `!=` for none. `\,` is a comma in a
 * value, and a value that is the whole text holds as well.
 */
export function conditionHolds(condition: FieldCondition, data: Record<string, unknown>): boolean {
    const value = ownValue(data, condition.field)
    switch (condition.operator) {
        case '=':
            return Array.isArray(value) ? value.some((one) => names(condition, String(one))) : isSet(value) && names(condition, String(value))
        case '!=':
            return !conditionHolds({ ...condition, operator: '=' }, data)
        case 'truthy':
            return isSet(value)
        case 'falsy':
            return !isSet(value)
    }
}

/**
 * What a field's conditional attributes make of it for the form's current values. Without conditions a
 * field is visible, enabled and not required by them.
 *
 * It reads `data` as it is given, for one field alone. In a whole form a condition does not see the value kept in
 * a field that is hidden now: `conditionStates` tells how each field stands there.
 */
export function conditionState(conditions: ConditionalAttributes | undefined, data: Record<string, unknown>): ConditionState {
    const holds = (condition: FieldCondition | undefined, otherwise: boolean) =>
        condition ? conditionHolds(condition, data) : otherwise
    const visible = holds(conditions?.visibleIf, true) && !holds(conditions?.hiddenIf, false)
    const enabled = holds(conditions?.enabledIf, true) && !holds(conditions?.disabledIf, false)
    return { visible, enabled, required: visible && enabled && holds(conditions?.requiredIf, false) }
}

/** Fields whose visibility waits on each other (`cyclic`), or one field whose visibility does not wait on itself. */
export interface VisibilityGroup {
    names: string[]
    cyclic: boolean
}

/**
 * The fields of a form in the order their visibility can be settled: each after the fields its `visible-if` and
 * `hidden-if` name. Fields that name each other in a circle come as one group. Takes time in proportion to the
 * number of fields and no call stack (Tarjan's strongly connected components, without recursion): the form may be
 * long and written by anyone.
 */
export function visibilityOrder(conditions: ReadonlyMap<string, ConditionalAttributes | undefined>): VisibilityGroup[] {
    const groups: VisibilityGroup[] = []
    const index = new Map<string, number>()
    const low = new Map<string, number>()
    const open: string[] = []
    const isOpen = new Set<string>()
    const namedBy = (name: string) => {
        const own = conditions.get(name)
        return [own?.visibleIf?.field, own?.hiddenIf?.field].filter((field): field is string => field !== undefined && conditions.has(field))
    }
    const lower = (name: string, to: number) => low.set(name, Math.min(low.get(name)!, to))

    for (const start of conditions.keys()) {
        if (index.has(start)) continue
        const path: Array<{ name: string; named: string[]; next: number }> = []
        const enter = (name: string) => {
            index.set(name, index.size)
            low.set(name, index.get(name)!)
            open.push(name)
            isOpen.add(name)
            path.push({ name, named: namedBy(name), next: 0 })
        }
        enter(start)
        while (path.length > 0) {
            const at = path[path.length - 1]
            if (at.next < at.named.length) {
                const named = at.named[at.next++]
                if (!index.has(named)) enter(named)
                else if (isOpen.has(named)) lower(at.name, index.get(named)!)
                continue
            }
            path.pop()
            if (path.length > 0) lower(path[path.length - 1].name, low.get(at.name)!)
            if (low.get(at.name) !== index.get(at.name)) continue
            const names = open.splice(open.lastIndexOf(at.name))
            for (const name of names) isOpen.delete(name)
            groups.push({ names, cyclic: names.length > 1 || at.named.includes(at.name) })
        }
    }
    return groups
}

/**
 * How every field of a form stands under its conditions for `data`, by name.
 *
 * A condition reads a field that is hidden now as blank: what a hidden field keeps is not an answer, so a field
 * shown for that answer goes with it. Fields whose visibility waits on each other in a circle read each other's
 * values as they are (the parser reports `condition-cycle`). A disabled field's value is read as any other.
 *
 * Read beside the form's data, it tells a field hidden or disabled by a condition from one left
 * blank, and a value kept in a field that is hidden now from an answer: the data alone cannot, since hiding a field
 * keeps its value. Whoever stores the data decides what to make of each.
 */
export function conditionStates(
    schema: Record<string, { conditions?: ConditionalAttributes }>,
    data: Record<string, unknown>,
): Record<string, ConditionState> {
    const fields = Object.entries(schema)
    const answers = { ...data }
    const hidden = new Set<string>()
    for (const { names } of visibilityOrder(new Map(fields.map(([name, field]) => [name, field.conditions])))) {
        const hiddenNow = names.filter((name) => !conditionState(schema[name].conditions, answers).visible)
        for (const name of hiddenNow) {
            hidden.add(name)
            delete answers[name]
        }
    }
    // Every visibility is settled: the other conditions read the answers that leaves.
    return Object.fromEntries(fields.map(([name, { conditions }]) => {
        const { enabled, required } = conditionState({ ...conditions, visibleIf: undefined, hiddenIf: undefined }, answers)
        const visible = !hidden.has(name)
        return [name, { visible, enabled, required: visible && required }]
    }))
}
