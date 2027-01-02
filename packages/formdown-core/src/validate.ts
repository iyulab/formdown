/**
 * Form validation: what each field declares (required, length, range, format, pattern — see
 * `constraints.ts`), the conditions that hide, disable or require it, and each field type's own validator.
 * For async and server-side validation, use ValidationManager.
 */

import { conditionStates } from './conditions.js'
import { constraintErrors, type ConstraintField, type ValidationMessages } from './constraints.js'
import { getDefaultExtensionManager } from './extensions/extension-manager.js'
import { ownValue } from './grammar.js'
import type { ConditionalAttributes, FieldError, ValidationResult } from './types.js'

export interface BasicFieldSchema extends ConstraintField {
    /** The field type; a type a plugin adds is checked by that plugin's `validator` as well. */
    type?: string
    /** `required-if` makes the field required; a field its conditions hide or disable is not validated. */
    conditions?: ConditionalAttributes
}

export interface ValidateOptions {
    /** Sentences to say instead of the default ones, by rule (`{label}`, `{min}`, `{max}` filled in). */
    messages?: Partial<ValidationMessages>
    /**
     * Refuse a value a choice field does not offer, for data that comes from outside the form. Off by default: a value
     * saved before its option was renamed stays valid. A field with an "other" choice takes any value either way.
     */
    offeredOnly?: boolean
}

/** The rules one field's value breaks, as errors on that field. */
export function validateField(value: unknown, schema: BasicFieldSchema, options: ValidateOptions = {}): FieldError[] {
    const field = schema.name || 'field'
    return constraintErrors(value, schema, options.messages, options.offeredOnly).map(({ message }) => ({ field, message }))
}

/**
 * Validates every field that can be filled in now: its declared rules (with `required-if`), then its
 * field type's own `validator` when a plugin registered one.
 */
export function validateForm(
    data: Record<string, unknown>,
    schema: Record<string, BasicFieldSchema>,
    options: ValidateOptions = {},
): ValidationResult {
    const errors: FieldError[] = []
    const states = conditionStates(schema, data)

    Object.entries(schema).forEach(([fieldName, fieldSchema]) => {
        const state = states[fieldName]
        // A field that cannot be filled in right now is not asked for.
        if (!state.visible || !state.enabled) return
        const value = ownValue(data, fieldName)
        errors.push(...validateField(value, {
            ...fieldSchema,
            name: fieldName,
            required: fieldSchema.required || state.required,
        }, options))
        for (const message of getDefaultExtensionManager().getFieldTypeRegistry().validate(value, { ...fieldSchema, name: fieldName })) {
            errors.push({ field: fieldName, message })
        }
    })

    return {
        isValid: errors.length === 0,
        errors
    }
}
