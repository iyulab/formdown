/**
 * Describes a relation (FK) attached to a field.
 */
export interface FieldRelation {
    /** Target entity name (e.g., "Customers") */
    target: string
    /** Relation type: 'fk' for one-to-many (->), 'many-to-many' for (<->) */
    type: 'fk' | 'many-to-many'
}

/**
 * One option of a choice field: the value it stores, and the text shown for it when that differs
 * (written `value=Label`; without a label the value is shown).
 */
export interface FieldOption {
    value: string
    label?: string
}

export interface Field {
    name: string
    type: string
    label: string
    required?: boolean
    placeholder?: string
    options?: FieldOption[]
    allowOther?: boolean
    otherLabel?: string
    format?: string
    pattern?: string
    content?: string  // For checkbox display text with priority: content > label > name
    value?: unknown   // Default value for the field
    attributes?: Record<string, unknown>
    description?: string
    errorMessage?: string
    inline?: boolean
    position?: number  // Position in the source content for form association
    group?: string    // Group ID for fieldset grouping
    conditions?: ConditionalAttributes  // Conditional visibility/behavior
    /** Worked out from other fields' numbers (`compute="quantity * price"`), not typed in; see `parseComputation`. */
    compute?: string
    relation?: FieldRelation  // FK relation metadata (-> or <->)
    /** What the form says about suggesting a value for the field (`suggest:*` attributes); see `FieldSuggest`. */
    suggest?: FieldSuggest
    span?: SourceSpan  // Where the field syntax is in the original source
    [key: string]: unknown  // Index signature for compatibility with FieldSchema
}

export interface ValidationRule {
    type: 'required' | 'pattern' | 'min' | 'max' | 'minlength' | 'maxlength' | 'step' | 'type' | 'custom'
    value?: any
    message?: string
}

export interface AccessibilityOptions {
    description?: string
    ariaLabel?: string
    ariaDescribedBy?: string
    role?: string
}

export interface ParseError {
    line: number
    message: string
}

export interface ParseResult {
    fields: Field[]
    errors: ParseError[]
}

export interface FormDeclaration {
    id: string
    attributes: Record<string, any>
    position?: number  // Position in the source content for nearest form logic
}

export interface DatalistDeclaration {
    id: string
    options: string[]
    position?: number
}

export interface GroupDeclaration {
    id: string
    label: string
    position?: number
    collapsible?: boolean
    collapsed?: boolean
}

/**
 * Conditional field visibility/behavior rules
 * Supports simple equality and boolean checks
 */
export interface FieldCondition {
    /** The field name to check */
    field: string
    /** Operator for comparison */
    operator: '=' | '!=' | 'truthy' | 'falsy'
    /** Value to compare against (for = and != operators) */
    value?: string
}

/**
 * Conditional attributes for fields
 */
export interface ConditionalAttributes {
    /** Show field only when condition is met */
    visibleIf?: FieldCondition
    /** Hide field when condition is met */
    hiddenIf?: FieldCondition
    /** Enable field only when condition is met */
    enabledIf?: FieldCondition
    /** Disable field when condition is met */
    disabledIf?: FieldCondition
    /** Make field required only when condition is met */
    requiredIf?: FieldCondition
}

/** A range of the original source text. Offsets are 0-based; line and column are 1-based. */
export interface SourceSpan {
    start: number
    end: number
    line: number
    column: number
}

/** A problem found while parsing. Parsing continues; nothing is dropped silently. */
export interface Diagnostic {
    code: string
    message: string
    severity: 'error' | 'warning'
    span?: SourceSpan
    /** The name of the field the problem is about, when it is about a field. */
    field?: string
    /**
     * Another name the problem involves, when it involves one: for `condition-unknown-field`, the name the
     * condition gives that no field of the form has; for `condition-cycle`, the next field of the circle.
     */
    related?: string
    /**
     * Text that, put in place of `span`, makes the source what it looks meant to be — when the parser can tell
     * (`unrecognized-field` for a field written without its brackets). An editor can offer it as a quick fix.
     */
    fix?: string
}

/** YAML front matter at the start of a document. */
export interface FrontMatter {
    /** Parsed mapping. Empty when the YAML is invalid (see diagnostics). */
    data: Record<string, unknown>
    /** The YAML text between the opening and closing lines, unchanged. */
    raw: string
    /** The whole block, opening and closing lines included. */
    span: SourceSpan
}

export interface FormdownContent {
    markdown: string
    forms: Field[]
    /** Leading YAML front matter, when the document has one. */
    frontMatter?: FrontMatter
    /** Problems found while parsing. Always present on results from parseFormdown(). */
    diagnostics?: Diagnostic[]
    formDeclarations?: FormDeclaration[]
    datalistDeclarations?: DatalistDeclaration[]
    groupDeclarations?: GroupDeclaration[]
}

/**
 * Reads the YAML text of a front matter block into the document's values. The parser
 * finds the block; a reader interprets it. `yamlFrontMatter` (from
 * `@formdown/core/front-matter`) is the standard one.
 */
export type FrontMatterReader = (raw: string, span: SourceSpan) => {
    data: Record<string, unknown>
    diagnostics: Diagnostic[]
}

export interface FormdownOptions {
    preserveMarkdown?: boolean
    fieldPrefix?: string
    inlineFieldDelimiter?: string
    autoGenerateFormIds?: boolean
    /**
     * Reads front matter values. Without one, a front matter block is still recognized
     * and kept out of the fields, but its values are not read (a
     * `front-matter-unread` warning says so). `parseFormdown()`, `getSchema()` and
     * `FormManager` read front matter with `yamlFrontMatter`.
     */
    frontMatter?: FrontMatterReader
}

// Schema-related types for getSchema() functionality
export interface FieldSchema {
    type: FieldType
    label?: string
    required?: boolean
    defaultValue?: any
    value?: any

    // Validation rules
    validation?: ValidationRules

    // Selection fields
    options?: FieldOption[]
    allowOther?: boolean
    otherLabel?: string

    // Layout and presentation
    layout?: 'inline' | 'vertical'
    placeholder?: string

    // HTML attributes
    htmlAttributes?: Record<string, any>

    // Metadata
    position?: number
    isInline?: boolean
    format?: string
    pattern?: string
    description?: string
    errorMessage?: string
    group?: string  // Group ID for fieldset grouping
    conditions?: ConditionalAttributes  // Conditional visibility/behavior
    /** Worked out from other fields' numbers (`compute="quantity * price"`), not typed in; see `parseComputation`. */
    compute?: string
    /** The record the field names (`@customer -> Customer: [select]`); see `FieldRelation`. */
    relation?: FieldRelation
    /** What the form says about suggesting a value for the field (`suggest:*` attributes). */
    suggest?: FieldSuggest
    /** A single checkbox shown as an on/off switch (`@notify: c[switch]`); its value is a boolean like any single checkbox's. */
    switch?: true
}

/**
 * What a form says about suggesting a value for a field, written as `suggest:*` attributes
 * (`@handler: [select options="kim,lee" suggest:role=judged suggest:policy=confirm]`). Formdown only reads and
 * checks these; a host that suggests values acts on them. They are never drawn on the page.
 */
export interface FieldSuggest {
    /** `judged`: a value the records can suggest. `observed`: a value written down as found — a clue for the others. */
    role?: 'judged' | 'observed'
    /** `offer`: suggest. `confirm`: suggest, but only the person puts the value in. `off`: never suggest. */
    policy?: 'offer' | 'confirm' | 'off'
    /** `false` keeps the field out of the clues for other fields — an identity such as a name. */
    evidence?: boolean
    /** The field whose value this field's choices depend on. */
    parent?: string
    /** How many leading characters of a value name its broader class — the chapter of a fault code. */
    coarse?: number
    /** Values that must not be missed: where one of them is the answer, a host asks rather than stays quiet. */
    mustCatch?: string[]
    /**
     * The name of a group of fields settled together — an industry and an occupation, a class and its detail. Where
     * one open field of the group has no suggestion, a host shows none for the others either.
     */
    together?: string
}

export type FieldType =
    | 'text' | 'email' | 'password' | 'tel' | 'url' | 'number'
    | 'date' | 'time' | 'datetime-local' | 'month' | 'week'
    | 'textarea' | 'select' | 'radio' | 'checkbox' | 'file'
    | 'color' | 'range' | 'toggle' | 'submit' | 'reset'

export interface ValidationRules {
    min?: number | string
    max?: number | string
    minlength?: number
    maxlength?: number
    step?: number
    pattern?: string
    accept?: string
}

export interface FormDownSchema {
    [fieldName: string]: FieldSchema
}

// Common event types
export interface FormdownEvent {
    type: 'parse' | 'render' | 'validate' | 'submit' | 'change'
    source: 'core' | 'ui' | 'editor'
    data: any
    target?: HTMLElement
}

// Validation result types
export interface FieldError {
    field: string
    message: string
}

export interface ValidationResult {
    isValid: boolean
    errors: FieldError[]
}

