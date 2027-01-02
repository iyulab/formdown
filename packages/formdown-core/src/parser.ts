import { Field, FieldRelation, FormdownContent, FormdownOptions, FormDeclaration, DatalistDeclaration, GroupDeclaration, FieldCondition, ConditionalAttributes, Diagnostic, FrontMatter, SourceSpan } from './types'
import { liftSuggestions } from './suggest.js'
import { NAME, TARGET, LABEL, LABEL_SPAN, ATTRIBUTES, CONDITIONAL_ATTRIBUTES, defaultLabel, hasOwn, isAttributeName, isValidName, pattern, tokenizeAttributes, attributeValue, quoteAttributeValue, scanAttributes } from './grammar.js'
import { findFrontMatter, FenceTracker, maskCodeSpans } from './source.js'

const TYPE_MARKER = String.raw`(?:dt|d|[#@%&t?TrscRFCMW$])`
const RELATION = String.raw`(?:(<->|->)\s*(${TARGET})\s*)?`

/** Features that make a block line shorthand rather than standard syntax. */
const SHORTHAND_MARKERS = [
    pattern(String.raw`^@${NAME}\*`),                                           // Required marker
    pattern(String.raw`^@${NAME}\{[^}]*\}`),                                    // Content
    pattern(String.raw`^@${NAME}\s*:\s*${TYPE_MARKER}\d*\[`),                   // Type marker
    pattern(String.raw`^@${NAME}${LABEL}\*`),                                    // Label + required
    pattern(String.raw`^@${NAME}${LABEL}\{[^}]*\}`),                             // Label + content
    pattern(String.raw`^@${NAME}${LABEL}\s*:\s*${TYPE_MARKER}\d*\[`),            // Label + type marker
    pattern(String.raw`^@${NAME}[^:]*(?:<->|->)\s*${TARGET}\s*:\s*${TYPE_MARKER}\d*\[`) // FK relation + type marker
]

/** Standard block syntax: @name(Label) [-> Target]: [type attributes]. The last group of each block pattern is what follows the brackets. */
const BLOCK_FIELD = pattern(String.raw`^@(${NAME})(?:${LABEL})?\s*${RELATION}:\s*${ATTRIBUTES}(.*)$`)

/** Shorthand block syntax: @name*{content}(Label) [-> Target]: marker[attributes] */
const SHORTHAND_BLOCK_FIELD = pattern(String.raw`^@(${NAME})(\*)?(?:\{(.*?)\})?(?:${LABEL})?\s*${RELATION}:\s*(?:(dt|d|[#@%&t?TrscRFCMW$])(\d*)?)?${ATTRIBUTES}(.*)$`)

/** Shorthand block syntax with the label first: @name(Label)*{content} [-> Target]: marker[attributes] */
const SHORTHAND_BLOCK_FIELD_LABEL_FIRST = pattern(String.raw`^@(${NAME})(?:${LABEL})?(\*)?(?:\{(.*?)\})?\s*${RELATION}:\s*(?:(dt|d|[#@%&t?TrscRFCMW$])(\d*)?)?${ATTRIBUTES}(.*)$`)

/** The types a field can be given by name in its brackets, `[select …]`. */
const INPUT_TYPES = ['text', 'email', 'password', 'number', 'tel', 'url', 'search',
    'date', 'time', 'datetime-local', 'month', 'week', 'color',
    'file', 'range', 'radio', 'checkbox', 'select', 'textarea',
    'submit', 'reset', 'button', 'hidden']

/** Something shaped like a block field whose name is not a valid name, e.g. `@1st: [text]`. */
const BLOCK_FIELD_CANDIDATE = /^@([^\s:([{*\-<>@\]]+)[^:]*:\s*\S*\[/u

/**
 * A block field written without its brackets: a type named after the colon, then nothing or attributes with values —
 * `@due: date`, `@kind: select options="a,b"`. A line like `@kim: text me later` is not taken for one.
 */
const BRACKETLESS_FIELD = pattern(String.raw`^@(${NAME})(?:${LABEL_SPAN})?\*?\s*:\s*(${INPUT_TYPES.join('|')})((?:\s+[\w-]+(?:=(?:"[^"]*"|'[^']*'|\S+))?)*)\s*$`)

import { getDefaultExtensionManager } from './extensions/extension-manager.js'
import type { HookContext } from './extensions/types.js'
import { escapeHtml } from './escape.js'
import { parseOptionList, formatOptions } from './options.js'
import { parseComputation } from './compute.js'
import { visibilityOrder } from './conditions.js'

// Private-use characters delimit inline field markers; they cannot collide with
// anything markdown or HTML gives meaning to
const INLINE_MARKER_OPEN = '\uE000'
const INLINE_MARKER_CLOSE = '\uE001'
const INLINE_MARKER = /\uE000(\d+)\uE001/g

export class FormdownParser {
    private options: FormdownOptions
    private formDeclarations: FormDeclaration[] = []
    private datalistDeclarations: DatalistDeclaration[] = []
    private groupDeclarations: GroupDeclaration[] = []
    private currentFormId: string | null = null
    private currentGroupId: string | null = null
    private formCounter = 1
    private defaultFormCreated = false
    private diagnostics: Diagnostic[] = []
    private lineStarts: number[] = []
    private sourceLines: string[] = []
    private currentLine = 0
    private markedInlineFields: Field[] = []
    /** Conditional attributes whose value could not be read, reported once every field is known. */
    private unreadableConditions: { field: Field; attribute: string; text: string }[] = []
    /** How many action elements of each kind the document has so far, for the names of unnamed ones. */
    private actionCounts = new Map<string, number>()

    constructor(options: FormdownOptions = {}) {
        this.options = {
            preserveMarkdown: true,
            fieldPrefix: '@',
            inlineFieldDelimiter: '___',
            autoGenerateFormIds: true,
            ...options
        }
    }

    parseFormdown(content: string): FormdownContent {
        // Reset state for each parse
        this.formDeclarations = []
        this.datalistDeclarations = []
        this.groupDeclarations = []
        this.currentFormId = null
        this.currentGroupId = null
        this.formCounter = 1
        this.defaultFormCreated = false
        this.diagnostics = []
        this.markedInlineFields = []
        this.unreadableConditions = []
        this.actionCounts = new Map()

        // Extension hooks: a failing hook is reported, never fatal
        const onHookError = (message: string) => {
            this.diagnostics.push({ code: 'hook-error', message, severity: 'error' })
        }
        const source = getDefaultExtensionManager().transformSync('pre-parse', { input: content }, content, onHookError)

        const extracted = this.extractFields(source)
        const fields = extracted.fields.map(field => getDefaultExtensionManager().transformSync(
            'field-parse',
            { input: field.span ? source.slice(field.span.start, field.span.end) : undefined, field },
            field,
            onHookError
        ))
        liftSuggestions(fields, diagnostic => this.diagnostics.push({ ...diagnostic, severity: 'warning' }))
        this.reportDuplicateNames(fields)
        this.reportConditions(fields)
        this.reportComputations(fields)
        this.reportSwitches(fields)
        for (const field of fields) this.reportAttributeNames(field.attributes, { field: field.name, ...(field.span && { span: field.span }) })

        const result: FormdownContent = {
            markdown: this.options.preserveMarkdown ? extracted.cleanedMarkdown : '',
            forms: fields,
            ...(extracted.frontMatter && { frontMatter: extracted.frontMatter }),
            diagnostics: this.diagnostics,
            formDeclarations: this.formDeclarations,
            datalistDeclarations: this.datalistDeclarations,
            groupDeclarations: this.groupDeclarations
        }
        return getDefaultExtensionManager().transformSync('post-parse', { input: source }, result, onHookError)
    }

    private extractFields(content: string): { fields: Field[], cleanedMarkdown: string, frontMatter?: FrontMatter } {
        const fields: Field[] = []
        const lines = content.split('\n')
        const cleanedLines: string[] = []

        this.sourceLines = lines
        this.lineStarts = []
        let offset = 0
        for (const line of lines) {
            this.lineStarts.push(offset)
            offset += line.length + 1
        }

        const block = findFrontMatter(content)
        const frontMatter = block ? this.readFrontMatter(block.raw, block.span) : undefined
        const firstBodyLine = block?.lineCount ?? 0
        const fences = new FenceTracker()

        for (let i = firstBodyLine; i < lines.length; i++) {
            const line = lines[i]
            this.currentLine = i

            // Code is not Formdown: fenced blocks pass through unchanged
            if (fences.next(line)) {
                cleanedLines.push(line)
                continue
            }

            // Check for @form declaration first
            const formDeclaration = this.parseFormDeclaration(line)
            if (formDeclaration) {
                this.formDeclarations.push(formDeclaration)
                this.reportAttributeNames(formDeclaration.attributes, { span: this.spanAt(line.search(/\S/), line.trim().length) })
                this.currentFormId = formDeclaration.id
                // Remove @form declaration from markdown
                cleanedLines.push('')
                continue
            }

            // Check for @datalist declaration
            const datalistDeclaration = this.parseDatalistDeclaration(line)
            if (datalistDeclaration) {
                this.datalistDeclarations.push(datalistDeclaration)
                // Remove @datalist declaration from markdown
                cleanedLines.push('')
                continue
            }

            // Check for shorthand datalist declaration: @#id: options
            const shorthandDatalist = this.parseShorthandDatalist(line)
            if (shorthandDatalist) {
                this.datalistDeclarations.push(shorthandDatalist)
                // Remove shorthand datalist declaration from markdown
                cleanedLines.push('')
                continue
            }

            // Check for group declaration: ## [Group Label] or ## [Group Label collapsible] or ## [Group Label collapsed]
            const groupDeclaration = this.parseGroupDeclaration(line, i)
            if (groupDeclaration) {
                // Close previous group if exists before starting new one
                if (this.currentGroupId) {
                    cleanedLines.push(`<!--FORMDOWN_GROUP_END_${this.currentGroupId}-->`)
                }
                this.groupDeclarations.push(groupDeclaration)
                this.currentGroupId = groupDeclaration.id
                // Insert placeholder for group start
                cleanedLines.push(`<!--FORMDOWN_GROUP_START_${groupDeclaration.id}-->`)
                continue
            }

            // Check if we're exiting a group (when encountering a non-group ## heading)
            if (this.currentGroupId && /^##\s+[^\[]/.test(line)) {
                // Regular ## heading ends the current group
                cleanedLines.push(`<!--FORMDOWN_GROUP_END_${this.currentGroupId}-->`)
                this.currentGroupId = null
            }

            // Check for table block (markdown table with inline fields)
            if (line.trim().startsWith('|')) {
                const tableResult = this.parseTableBlock(lines, i)
                if (tableResult) {
                    // Associate table fields with current form
                    tableResult.fields.forEach(field => this.associateFieldWithForm(field))
                    fields.push(...tableResult.fields)
                    // Add table HTML or placeholder
                    cleanedLines.push(tableResult.tableHtml)
                    // Skip processed lines
                    i = tableResult.endIndex
                    continue
                }
            }

            // Extract block fields
            const blockField = this.parseBlockField(line)
            if (blockField) {
                const trimmed = line.trim()
                blockField.span = this.spanAt(line.indexOf(trimmed), trimmed.length)
                // Associate field with current form
                this.associateFieldWithForm(blockField)
                fields.push(blockField)
                // Insert placeholder for field position (using a format that won't be interpreted as markdown)
                cleanedLines.push(`<!--FORMDOWN_FIELD_${fields.length - 1}-->`)
                continue
            }

            this.checkBlockFieldSyntax(line)

            // Extract inline fields
            const { cleanedLine, inlineFields } = this.parseInlineFields(line)
            // Associate inline fields with current form
            inlineFields.forEach(field => this.associateFieldWithForm(field))
            fields.push(...inlineFields)
            cleanedLines.push(cleanedLine)
        }

        // Close any remaining open group at the end of content
        if (this.currentGroupId) {
            cleanedLines.push(`<!--FORMDOWN_GROUP_END_${this.currentGroupId}-->`)
        }

        // Values in front matter belong to the document and take precedence over
        // defaults written in the fields themselves
        const data = frontMatter?.data
        if (data) {
            for (const field of fields) {
                if (Object.prototype.hasOwnProperty.call(data, field.name)) {
                    field.value = data[field.name]
                }
            }
        }

        return {
            fields,
            cleanedMarkdown: this.placeInlineFields(cleanedLines.join('\n'), fields),
            frontMatter
        }
    }

    /** Read a front matter block's values with the configured reader, if there is one. */
    private readFrontMatter(raw: string, span: SourceSpan): FrontMatter {
        const reader = this.options.frontMatter
        if (reader) {
            const { data, diagnostics } = reader(raw, span)
            this.diagnostics.push(...diagnostics)
            return { data, raw, span }
        }
        if (raw.trim() !== '') {
            this.diagnostics.push({
                code: 'front-matter-unread',
                message: 'Front matter was found but its values were not read: give the parser a front matter reader (yamlFrontMatter from @formdown/core/front-matter)',
                severity: 'warning',
                span
            })
        }
        return { data: {}, raw, span }
    }

    /**
     * A stand-in for an inline field while its line is parsed. The field's index among
     * all fields is only known once the whole document is parsed; `placeInlineFields`
     * then swaps the marker for the generator's field placeholder, so inline fields are
     * rendered like block fields — from the final field, with its bound value and the
     * render hooks.
     */
    private inlineMarker(field: Field): string {
        this.markedInlineFields.push(field)
        return `${INLINE_MARKER_OPEN}${this.markedInlineFields.length - 1}${INLINE_MARKER_CLOSE}`
    }

    private placeInlineFields(markdown: string, fields: Field[]): string {
        const marked = this.markedInlineFields
        this.markedInlineFields = []
        const indexes = new Map(fields.map((field, index) => [field, index]))
        return markdown.replace(INLINE_MARKER, (_, k: string) => `<!--FORMDOWN_FIELD_${indexes.get(marked[Number(k)]) ?? -1}-->`)
    }

    private parseBlockField(line: string): Field | null {
        const trimmedLine = line.trim()
        
        // Try to parse using registered field type extensions first
        const context: HookContext = {
            input: trimmedLine
        }
        
        let extensionField: Field | null = null
        try {
            extensionField = getDefaultExtensionManager().getFieldTypeRegistry().parseField(trimmedLine, context)
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error)
            this.diagnostics.push({ code: 'field-type-error', message: `A field type failed to parse "${trimmedLine}": ${reason}`, severity: 'error' })
        }
        if (extensionField) {
            return extensionField
        }
        
        // Check for new action element syntax: @[action "label" attributes]
        const actionField = this.parseActionElement(trimmedLine)
        if (actionField) {
            return actionField
        }
        
        // Check if this could be shorthand syntax (has shorthand-specific features)
        // Standard syntax: @name(Label): [type attributes] should NOT be treated as shorthand
        // Shorthand syntax: @name*: [], @name{pattern}: [], @name: @[], etc.
        // FK relation syntax with type marker: @name -> Target: s[], @name* -> Target: c[]
        const hasShorthandMarker = SHORTHAND_MARKERS.some(marker => marker.test(trimmedLine))
        
        if (hasShorthandMarker) {
                const shorthandField = this.parseShorthandBlockField(trimmedLine)
            if (shorthandField) return shorthandField
        }
        
        // Fall back to standard syntax
        // Use a more sophisticated regex that handles quoted content with brackets
        // Also supports FK relation syntax: @name -> Target: [...] or @name <-> Target: [...]
        const match = trimmedLine.match(BLOCK_FIELD)
        if (!match) return null

        const [, name, customLabel, arrow, relationTarget, typeAndAttributes, trailing] = match
        const field = this.createField(name, customLabel, typeAndAttributes)
        if (field) this.checkTextAfterField(name, trailing)

        // Attach relation metadata if FK syntax was used
        if (field && relationTarget) {
            field.relation = {
                target: relationTarget,
                type: arrow === '<->' ? 'many-to-many' : 'fk'
            }
        }

        return field
    }

    private parseShorthandBlockField(line: string): Field | null {
        // Pattern: @fieldName*{content}(label) [-> Target]: typeMarker[attributes] OR @fieldName(label)*{content} [-> Target]: typeMarker[attributes]
        // Examples: @email*: @[], @name(Full Name)*{^[A-Z][a-z]+$}: [], @size{S,M,L}: r[]
        // FK relation: @customer_id* -> Customers: s[], @tags <-> Tags: c[]
        // Handle 'dt' as a special case (two-character type marker)
        // Make type marker optional to handle cases like @name*: []
        // Handle both orders: @name*{content}(label) and @name(label)*{content}
        // Fixed pattern with nested brace support
        let shorthandMatch = line.match(SHORTHAND_BLOCK_FIELD)

        // Try alternative order: @name(label)*{content}
        if (!shorthandMatch) {
            shorthandMatch = line.match(SHORTHAND_BLOCK_FIELD_LABEL_FIRST)
            if (shorthandMatch) {
                // Reorder to match expected destructuring: [, name, requiredMarker, content, customLabel, arrow, relationTarget, typeMarker, rowsOrModifier, attributes]
                const [, name, customLabel, requiredMarker, content, arrow, relationTarget, typeMarker, rowsOrModifier, attributes, trailing] = shorthandMatch
                shorthandMatch = [shorthandMatch[0], name, requiredMarker, content, customLabel, arrow, relationTarget, typeMarker, rowsOrModifier, attributes, trailing]
            }
        }

        if (!shorthandMatch) {
            return null
        }

        const [, name, requiredMarker, content, customLabel, arrow, relationTarget, typeMarker, rowsOrModifier, attributes, trailing] = shorthandMatch

        // Only process as shorthand if it has shorthand features (required marker, content defined, custom label, type marker, rows, or relation)
        // Note: content === '' (empty string) is different from content === undefined (no braces)
        if (!requiredMarker && content === undefined && !customLabel && !typeMarker && !rowsOrModifier && !relationTarget) {
            return null // Let standard parser handle this
        }

        // Convert shorthand to standard field
        const field = this.convertShorthandToField(name, requiredMarker, content, customLabel, typeMarker || '', rowsOrModifier, attributes)
        if (field) this.checkTextAfterField(name, trailing)

        // Attach relation metadata if FK syntax was used
        if (field && relationTarget) {
            field.relation = {
                target: relationTarget,
                type: arrow === '<->' ? 'many-to-many' : 'fk'
            }
        }

        return field
    }

    /**
     * Parse inline fields in `source`, which starts at `column` (0-based) of the current line.
     */
    /**
     * Finds the inline fields of one line. Each field is replaced by a marker (see
     * `inlineMarker`) instead of finished markup.
     */
    private parseInlineFields(source: string, column = 0): { cleanedLine: string, inlineFields: Field[] } {
        const inlineFields: Field[] = []
        // Inline code is not Formdown: blank out code spans (offsets are unchanged)
        const { masked: line, restore } = maskCodeSpans(source)
        // Shorthand replacements change the length of the line; the standard pass maps
        // its offsets back to the source through these
        const replacements: { at: number, delta: number }[] = []
        const delimiter = this.options.inlineFieldDelimiter!

        // Support shorthand inline fields: typeMarker___@fieldName*{content}(label)[attributes] or typeMarker___@fieldName*{content}: type[attributes]
        // Examples: @___@email*, #___@age, d___@birth_date{yyyy-MM-dd}: [attributes], ___@service{options}: s[]
        // Note: need to handle single 'd' separately from 'dt'
        this.checkInlineFieldSyntax(line, delimiter, column)

        const shorthandPattern = pattern(String.raw`(dt|d|[#@%&t?TrscRFCMW$]?)${delimiter}@(${NAME})(\*)?(?:\{([^}]*)\})?(?:${LABEL})?(?:${ATTRIBUTES}|:\s*([^\s]*?)${ATTRIBUTES})?`, 'g')
        
        let cleanedLine = line.replace(shorthandPattern, (match, typeMarker, name, requiredMarker, content, customLabel, attributes, colonType, colonAttributes, offset: number) => {
            // Only process as shorthand if it has actual shorthand features
            // Custom labels are also standard features, so only process if we have
            // type markers, required markers, content, or attributes
            if (!typeMarker && !requiredMarker && !content && !attributes && !colonType && !colonAttributes) {
                return match // Let standard parser handle this
            }

            // If attributes start with a valid input type (like "text required"),
            // let the standard parser handle it instead of shorthand parser
            if (!typeMarker && attributes) {
                const firstWord = attributes.split(/\s/)[0]
                if (INPUT_TYPES.includes(firstWord)) {
                    return match // Let standard parser handle this
                }
            }

            const finalTypeMarker = typeMarker || colonType || ''
            const finalAttributes = attributes || colonAttributes || ''
            const field = this.convertShorthandToField(name, requiredMarker, content, customLabel, finalTypeMarker, '', finalAttributes)
            if (field) {
                field.inline = true
                field.span = this.spanAt(column + offset, match.length)
                inlineFields.push(field)
                const markup = this.inlineMarker(field)
                replacements.push({ at: offset, delta: markup.length - match.length })
                return markup
            }
            return match
        })

        // Fallback to standard inline pattern for non-shorthand syntax
        // Support both: ___@name[attributes] and ___@name{options}: type[]
        // Occurrences the shorthand pass handled were already replaced with markup, so
        // everything this pass matches is still unprocessed source. (Comparing names here
        // used to drop a second field that happened to share a name.)
        const standardPattern = pattern(String.raw`${delimiter}@(${NAME})(?:\{([^}]*)\})?(?:${LABEL})?(?::\s*([^\s]*?)${ATTRIBUTES}|${ATTRIBUTES})?`, 'g')
        cleanedLine = cleanedLine.replace(standardPattern, (match, name, options, customLabel, colonType, colonAttributes, directAttributes, offset: number) => {
            // Determine type and attributes
            let finalTypeAndAttributes = 'text'
            if (colonType && colonAttributes !== undefined) {
                // Pattern: ___@name{options}: type[attributes]
                finalTypeAndAttributes = colonAttributes.trim() ? `${colonType} ${colonAttributes}` : colonType
            } else if (directAttributes !== undefined) {
                // Pattern: ___@name[attributes]
                finalTypeAndAttributes = directAttributes
            }

            // Create field
            const field = this.createField(name, customLabel, finalTypeAndAttributes)

            // Handle options if present
            if (field && options) {
                if (['select', 'radio', 'checkbox'].includes(field.type)) {
                    const list = parseOptionList(options)
                    if (list.options.length > 0) field.options = list.options
                    if (list.allowOther) {
                        field.allowOther = true
                        if (list.otherLabel) field.otherLabel = list.otherLabel
                    }
                } else {
                    // Other types get the options as suggestions to type
                    const datalistId = this.declareDatalist(options)
                    if (datalistId) {
                        field.attributes = field.attributes || {}
                        field.attributes.list = datalistId
                    }
                }
            }
            if (field) {
                field.inline = true
                // Replacements are in source order; each one's position in this pass's text
                // is its source position plus the growth of the replacements before it
                let shift = 0
                for (const { at, delta } of replacements) {
                    if (at + shift >= offset) break
                    shift += delta
                }
                field.span = this.spanAt(column + offset - shift, match.length)
                inlineFields.push(field)
                return this.inlineMarker(field)
            }
            return match
        })

        // The two passes find fields out of order; report them in source order
        inlineFields.sort((a, b) => a.span!.start - b.span!.start)
        return { cleanedLine: restore(cleanedLine), inlineFields }
    }

    private convertShorthandToField(
        name: string, 
        requiredMarker: string | undefined, 
        content: string | undefined, 
        customLabel: string | undefined, 
        typeMarker: string, 
        rowsOrModifier: string, 
        attributes: string
    ): Field | null {
        // Determine type from type marker
        const typeMap: Record<string, string> = {
            '@': 'email',
            '#': 'number',
            '%': 'tel',
            '&': 'url',
            'd': 'date',
            't': 'time',
            'dt': 'datetime-local',
            '?': 'password',
            'T': 'textarea',
            'r': 'radio',
            's': 'select',
            'c': 'checkbox',
            'R': 'range',
            'F': 'file',
            'C': 'color',
            'M': 'month',
            'W': 'week',
            '$': 'number'  // Money input - will add currency formatting
        }
        
        // Without a marker the brackets may name the type, as in standard syntax: `@status*: [select …]`
        const namedType = typeMarker ? undefined : tokenizeAttributes(attributes ?? '').find(t => t.value === undefined && INPUT_TYPES.includes(t.key))?.key
        const type = typeMap[typeMarker] || namedType || 'text'
        
        // Create base field attributes
        let fieldAttributes = attributes ? this.parseAttributes(attributes) : {}
        if (namedType) delete fieldAttributes[namedType]
        
        // Add required if marked
        if (requiredMarker === '*') {
            fieldAttributes.required = true
        }
        
        // Add rows for textarea
        if (type === 'textarea' && rowsOrModifier) {
            fieldAttributes.rows = parseInt(rowsOrModifier, 10)
        }
        
        // Add money-specific attributes
        if (typeMarker === '$') {
            fieldAttributes.inputmode = 'decimal'
            fieldAttributes.step = '0.01'
            if (!fieldAttributes.placeholder) {
                fieldAttributes.placeholder = '0.00'
            }
        }
        
        // Interpret content based on type
        if (content) {
            const choiceMarker: Record<string, string> = { select: 's', radio: 'r', checkbox: 'c' }
            const contentInterpreted = this.interpretContent(content, typeMarker || choiceMarker[type] || '')
            fieldAttributes = { ...fieldAttributes, ...contentInterpreted }
        }

        // Build the type and attributes string for createField
        const typeAndAttributes = this.buildTypeAndAttributesString(type, fieldAttributes)

        return this.createField(name, customLabel, typeAndAttributes)
    }

    private interpretContent(content: string, typeMarker: string): Record<string, any> {
        // Selection types: options attribute
        if (['r', 's', 'c'].includes(typeMarker)) {
            const list = parseOptionList(content)
            const result: Record<string, any> = { options: formatOptions(list.options) }
            if (list.allowOther) {
                result['allow-other'] = true
                if (list.otherLabel) {
                    result['other-label'] = list.otherLabel
                }
            }
            return result
        }
        
        // Date/time types: format attribute
        if (['d', 't', 'dt'].includes(typeMarker)) {
            return { format: content }
        }
        
        // Check if content looks like a regex pattern or mask before treating as datalist
        // Prioritize comma-separated lists as datalist unless it's clearly a regex
        const hasComma = content.includes(',')
        const isRegexPattern = content.match(/^\^.*\$$/) ||              // Full regex pattern: ^pattern$
                              (content.includes('[') && content.includes(']') && !hasComma) || // Character class without comma
                              content.includes('\\')                     // Escape sequences: \d, \w
        const isMaskPattern = content.includes('#') ||                   // Mask pattern: ###-##-####
                             (!hasComma && content.includes('*'))        // Glob without comma: prefix*
        
        const isPattern = isRegexPattern || isMaskPattern
        
        // If it looks like a pattern, treat as pattern validation
        if (isPattern) {
            let pattern = content
            
            // Check if it's a mask pattern (contains # or simple *)
            if (content.includes('#') || (content.includes('*') && !content.match(/^\^.*\$$/))) {
                pattern = '^' + content
                    .replace(/[().\/]/g, '\\$&')    // Escape special characters except dash
                    .replace(/-/g, '\\-')           // Escape dash separately 
                    .replace(/#{1,}/g, (match) => `\\d{${match.length}}`)  // ### → \d{3}
                    .replace(/\*/g, '.*')           // * → .*
                    .replace(/\?/g, '.')            // ? → .
                    + '$'
            }
            
            return { pattern }
        }
        
        // Datalist shorthand: automatically create datalist and set list attribute
        // Example: @country{Korea,Japan,China}: [text autocomplete] or @status{Active}: [text]
        // Create datalist for content that's not used by selection types or date/time types
        if (content && !['r', 's', 'c', 'd', 't', 'dt'].includes(typeMarker)) {
            // For non-selection/non-datetime types, check if content should be datalist or pattern
            if (hasComma || (!isRegexPattern && content.length > 0)) {
                const datalistId = this.declareDatalist(content)
                if (datalistId) return { list: datalistId }
            }
        }
        
        // Default: treat as pattern for single values or unrecognized formats
        return { pattern: content }
    }

    private parseAttributes(attributeString: string): Record<string, any> {
        const attributes: Record<string, any> = {}
        for (const token of tokenizeAttributes(attributeString)) {
            attributes[token.key] = token.key === 'required' ? true : attributeValue(token)
        }
        return attributes
    }

    private buildTypeAndAttributesString(type: string, attributes: Record<string, any>): string {
        const parts = [type]
        
        for (const [key, value] of Object.entries(attributes)) {
            if (value === true) {
                parts.push(key)
            } else if (typeof value === 'string') {
                parts.push(`${key}=${quoteAttributeValue(value)}`)
            } else {
                parts.push(`${key}=${value}`)
            }
        }
        
        return parts.join(' ')
    }

    private createField(name: string, customLabel: string | undefined, typeAndAttributes: string): Field | null {
        // Validate field name (must not start with a number)
        if (/^\d/.test(name) || !name.trim()) {
            return null // Skip invalid field names instead of throwing
        }

        // Handle empty brackets - default to text input
        if (!typeAndAttributes.trim()) {
            return {
                name,
                type: 'text',
                label: customLabel || defaultLabel(name),
                attributes: {}
            }
        }

        // Parse type and attributes more carefully using regex
        const matches = tokenizeAttributes(typeAndAttributes)

        if (matches.length === 0) return null

        // Find the type (first match without a value, or 'text' as default)
        let type = 'text'
        let typeIndex = -1
        
        for (let i = 0; i < matches.length; i++) {
            const token = matches[i]
            const key = token.key
            const hasValue = token.value !== undefined
            const text = token.value ?? ''
            // If this key has no value and is a valid field type, use it as the type
            if (!hasValue) {
                // Map shorthand types to full types
                const shorthandTypeMap: Record<string, string> = {
                    's': 'select',
                    'r': 'radio',
                    'c': 'checkbox',
                    'T': 'textarea',
                    '@': 'email',
                    '#': 'number',
                    '%': 'tel',
                    '$': 'number', // price
                    '?': 'password',
                    't': 'time',
                    'd': 'date',
                    'dt': 'datetime-local'
                }

                const fullType = shorthandTypeMap[key] || key

                // Check if it's a valid HTML input type or special form type
                if (INPUT_TYPES.includes(fullType)) {
                    type = fullType
                    typeIndex = i
                    break
                }
            }
        }

        const field: Field = {
            name,
            type,
            label: customLabel || defaultLabel(name),
            attributes: {}
        }

        // Process all attributes, skipping the one we used as type
        for (let i = 0; i < matches.length; i++) {
            if (i === typeIndex) continue // Skip the type match
            const token = matches[i]
            const key = token.key
            const hasValue = token.value !== undefined
            const text = token.value ?? ''

            if (key === 'required') {
                field.required = true
            } else if (key === 'label' && hasValue) {
                field.label = text
            } else if (key === 'placeholder' && hasValue) {
                field.placeholder = text
            } else if (key === 'description' && hasValue) {
                field.description = text
            } else if (key === 'error-message' && hasValue) {
                field.errorMessage = text
            } else if (key === 'compute' && hasValue) {
                field.compute = text
            } else if (key === 'options' && hasValue) {
                const optionsValue = text
                if (['radio', 'checkbox', 'select'].includes(type)) {
                    if (optionsValue) {
                        const list = parseOptionList(optionsValue)
                        field.options = list.options
                        if (list.allowOther) {
                            field.allowOther = true
                            if (list.otherLabel) {
                                field.otherLabel = list.otherLabel
                            }
                        }
                    } else {
                        field.options = []
                    }
                }
            } else if (key === 'allow-other') {
                field.allowOther = true
            } else if (key === 'other-label' && hasValue) {
                field.otherLabel = text
            } else if (key === 'format' && hasValue) {
                field.format = text
            } else if (key === 'pattern' && hasValue) {
                field.pattern = text
            } else if (key === 'content' && hasValue) {
                field.content = text
            } else if (key === 'value') {
                // Quoted values stay strings; bare ones may be numbers or booleans; no value is ''
                field.value = hasValue ? attributeValue(token) : ''
            } else if (key === 'datalist' && hasValue) {
                // Handle datalist attribute
                const datalistValue = text

                if (datalistValue.startsWith('#')) {
                    // Reference to a declared datalist: datalist="#id"
                    field.attributes!['list'] = datalistValue.slice(1)
                } else {
                    // Inline options: datalist="option1,option2,option3"
                    const options = datalistValue.split(',').map((opt: string) => opt.trim()).filter((opt: string) => opt.length > 0)
                    if (options.length > 0) {
                        const datalistId = this.generateDatalistId(datalistValue)
                        field.attributes!['list'] = datalistId
                        // Create datalist declaration if it doesn't exist
                        const existingDatalist = this.datalistDeclarations.find(d => d.id === datalistId)
                        if (!existingDatalist) {
                            this.datalistDeclarations.push({
                                id: datalistId,
                                options
                            })
                        }
                    }
                }
            } else if (hasOwn(CONDITIONAL_ATTRIBUTES, key) && hasValue) {
                const condition = this.parseCondition(text)
                if (condition) {
                    field.conditions = { ...field.conditions, [CONDITIONAL_ATTRIBUTES[key]]: condition }
                } else {
                    this.unreadableConditions.push({ field, attribute: key, text })
                }
            } else if (hasValue) {
                field.attributes![key] = attributeValue(token)
            } else {
                field.attributes![key] = true
            }
        }

        return field
    }

    /** A span of `length` characters at `column` (0-based) of the line being parsed. */
    private spanAt(column: number, length: number): SourceSpan {
        const start = (this.lineStarts[this.currentLine] ?? 0) + column
        return { start, end: start + length, line: this.currentLine + 1, column: column + 1 }
    }

    /** An attribute whose name HTML does not allow is left out of the form. */
    private reportAttributeNames(attributes: Record<string, unknown> | undefined, where: Pick<Diagnostic, 'field' | 'span'>): void {
        for (const name of Object.keys(attributes ?? {})) {
            if (isAttributeName(name)) continue
            this.diagnostics.push({
                code: 'invalid-attribute-name',
                message: `${JSON.stringify(name)} cannot be the name of an attribute, so it is left out of the form`,
                severity: 'warning',
                ...where,
            })
        }
    }

    /** Record a diagnostic about the whole of the line being parsed, `line` as written. */
    private reportLine(code: string, message: string, line: string, severity: Diagnostic['severity'] = 'warning'): void {
        const column = Math.max(0, line.search(/\S/))
        this.report(code, message, column, line.trim().length, severity)
    }

    /** Record a diagnostic located at `column` (0-based) of the line being parsed. */
    private report(code: string, message: string, column: number, length: number, severity: Diagnostic['severity'] = 'error'): void {
        const start = (this.lineStarts[this.currentLine] ?? 0) + column
        this.diagnostics.push({
            code,
            message,
            severity,
            span: { start, end: start + length, line: this.currentLine + 1, column: column + 1 }
        })
    }

    /** Report attribute brackets starting at `open` that do not close on this line; says whether it did. */
    private checkAttributeBrackets(line: string, open: number, from: number, base = 0): boolean {
        const scan = scanAttributes(line, open)
        if (!('error' in scan)) return false
        this.report(scan.error,
            scan.error === 'unterminated-quoted-value'
                ? 'A quoted attribute value is never closed; attribute values cannot span lines'
                : 'Field attributes are opened with "[" but never closed with "]"',
            base + from, line.length - from)
        return true
    }

    /**
     * A line shaped like a block field that did not parse: an invalid name, unclosed brackets, or a shape
     * the parser does not read — which would otherwise leave the line as text with no field and no word.
     */
    private checkBlockFieldSyntax(line: string): void {
        const trimmed = line.trim()
        const candidate = trimmed.match(BLOCK_FIELD_CANDIDATE)
        if (!candidate) {
            this.checkBracketlessField(line, trimmed)
            return
        }
        const column = line.indexOf(trimmed)
        if (!isValidName(candidate[1])) {
            this.report('invalid-field-name',
                candidate[1] === '__proto__'
                    ? '"__proto__" cannot be a field name: a value under it is not kept in the form\'s data'
                    : `"${candidate[1]}" is not a valid field name: names start with a letter or underscore`,
                column, candidate[0].length)
            return
        }
        if (this.checkAttributeBrackets(line, column + candidate[0].length - 1, column)) return
        const colon = trimmed.indexOf(':')
        const afterColon = trimmed.slice(colon + 1)
        const hint = /^\s*\S*\{/.test(afterColon)
            ? ` In shorthand, the braces go after the name: @${candidate[1]}{…}: r[]`
            : ''
        this.report('unrecognized-field',
            `This line looks like the field "${candidate[1]}" but is not read as one, so it shows as text.${hint}`,
            column, trimmed.length, 'warning')
        const fix = hint ? this.bracesMoved(trimmed, colon) : undefined
        Object.assign(this.diagnostics[this.diagnostics.length - 1], { field: candidate[1], ...(fix && { fix }) })
    }

    /**
     * A shorthand line with its braces written after the colon (`@browser: r{Chrome,Firefox}[]`) as it reads — the braces
     * moved after the name, `@browser{Chrome,Firefox}: r[]` — when that is a field; otherwise undefined.
     */
    private bracesMoved(trimmed: string, colon: number): string | undefined {
        const moved = trimmed.slice(colon + 1).match(/^(\s*\S*?)\{([^}]*)\}(.*)$/)
        if (!moved) return undefined
        const [, marker, content, rest] = moved
        const fix = `${trimmed.slice(0, colon).trimEnd()}{${content}}:${marker}${rest}`
        return fix.match(SHORTHAND_BLOCK_FIELD_LABEL_FIRST) ? fix : undefined
    }

    /** A block field whose type and attributes were written without the brackets that make it a field. */
    private checkBracketlessField(line: string, trimmed: string): void {
        const bare = trimmed.match(BRACKETLESS_FIELD)
        if (!bare || !isValidName(bare[1])) return
        const [, name, type, rest] = bare
        if (rest.trim() !== '' && !rest.includes('=')) return
        const fix = `${trimmed.slice(0, trimmed.indexOf(':') + 1)} [${type}${rest.trimEnd()}]`
        this.report('unrecognized-field',
            `This line looks like the field "${name}" but is not read as one, so it shows as text. Its type and attributes go in brackets: ${fix}`,
            line.indexOf(trimmed), trimmed.length, 'warning')
        Object.assign(this.diagnostics[this.diagnostics.length - 1], { field: name, fix })
    }

    /**
     * Text after a block field's closing bracket belongs to no field and is not shown. A note (`// …`, `# …`)
     * is meant for whoever reads the source; anything else is reported, another field on the line above all —
     * a framework that joins the lines of its template leaves only the first field of a form.
     */
    private checkTextAfterField(name: string, trailing: string): void {
        const text = trailing.trim()
        if (text === '' || /^(?:\/\/|#)/.test(text)) return
        const line = this.sourceLines[this.currentLine] ?? ''
        const isField = text.startsWith('@')
        this.report('text-after-field',
            isField
                ? `The text after the field "${name}" looks like another field, but only the first field of a line is read. Write each field on its own line`
                : `The text after the field "${name}" is not shown. To caption the field, write it as its label: @${name}(…): […]`,
            line.trimEnd().length - text.length, text.length, 'warning')
        Object.assign(this.diagnostics[this.diagnostics.length - 1], { field: name, ...(isField && { fix: `\n${text}` }) })
    }

    /** Inline field markers that cannot become fields. */
    private checkInlineFieldSyntax(line: string, delimiter: string, base = 0): void {
        const invalidName = pattern(String.raw`${delimiter}@(\p{N}[\p{L}\p{N}_]*)`, 'g')
        for (const match of line.matchAll(invalidName)) {
            this.report('invalid-field-name',
                `"${match[1]}" is not a valid field name: names start with a letter or underscore`,
                base + match.index!, match[0].length)
        }

        const opening = pattern(String.raw`${delimiter}@${NAME}(?:\{[^}]*\})?(?:${LABEL_SPAN})?(?::\s*[^\s\[]*)?\[`, 'g')
        for (const match of line.matchAll(opening)) {
            this.checkAttributeBrackets(line, match.index! + match[0].length - 1, match.index!, base)
        }
    }

    /** Field names must be unique within a document; each later occurrence is reported where it is. */
    private reportDuplicateNames(fields: Field[]): void {
        const seen = new Set<string>()
        for (const field of fields) {
            if (seen.has(field.name)) {
                this.diagnostics.push({
                    code: 'duplicate-field-name',
                    message: `Field name "${field.name}" is used more than once`,
                    severity: 'warning',
                    field: field.name,
                    ...(field.span && { span: field.span })
                })
            }
            seen.add(field.name)
        }
    }

    /**
     * A condition that could not be read leaves its field unconditional, and one naming a field the form
     * does not have never holds (or always does): both are reported where the field is.
     */
    private reportConditions(fields: Field[]): void {
        for (const { field, attribute, text } of this.unreadableConditions) {
            this.diagnostics.push({
                code: 'invalid-condition',
                message: `${attribute}="${text}" cannot be read: a condition is "field", "!field", "field=value" or "field!=value"`,
                severity: 'warning',
                field: field.name,
                ...(field.span && { span: field.span })
            })
        }
        const names = new Set(fields.map(field => field.name))
        for (const field of fields) {
            // One problem per name a field's conditions miss, however many of its conditions name it.
            const missing = new Map<string, string[]>()
            for (const [attribute, property] of Object.entries(CONDITIONAL_ATTRIBUTES)) {
                const condition = field.conditions?.[property]
                if (condition && !names.has(condition.field)) missing.set(condition.field, [...(missing.get(condition.field) ?? []), attribute])
            }
            for (const [name, attributes] of missing) {
                this.diagnostics.push({
                    code: 'condition-unknown-field',
                    message: `${attributes.join(' and ')} ${attributes.length > 1 ? 'name' : 'names'} "${name}", which is not a field of this form`,
                    severity: 'warning',
                    field: field.name,
                    related: name,
                    ...(field.span && { span: field.span })
                })
            }
        }
        this.reportConditionCycles(fields)
    }

    /** Fields shown or hidden by each other have no order to settle them in: reported once per circle, at its first field. */
    private reportConditionCycles(fields: Field[]): void {
        const byName = new Map(fields.map((field, at) => [field.name, { field, at }]))
        for (const { names, cyclic } of visibilityOrder(new Map(fields.map(field => [field.name, field.conditions])))) {
            if (!cyclic) continue
            const members = new Set(names)
            const first = names.map(name => byName.get(name)!).reduce((a, b) => (b.at < a.at ? b : a)).field
            const own = first.conditions
            const next = [own?.visibleIf?.field, own?.hiddenIf?.field].find(name => name !== undefined && members.has(name))!
            this.diagnostics.push({
                code: 'condition-cycle',
                message: names.length === 1
                    ? `"${first.name}" is shown or hidden by its own value`
                    : `"${first.name}" is shown or hidden by "${next}", which depends on "${first.name}" in turn`,
                severity: 'warning',
                field: first.name,
                related: next,
                ...(first.span && { span: first.span })
            })
        }
    }

    /**
     * A computed value that cannot be read is never worked out, and one reading a field the form does not have never
     * has a value: both are reported where the field is.
     */
    /** `switch` shows one value turned on or off, so it belongs to a single checkbox. */
    private reportSwitches(fields: Field[]): void {
        for (const field of fields) {
            if (field.attributes?.switch === undefined) continue
            if (field.type === 'checkbox' && !field.options?.length) continue
            this.diagnostics.push({
                code: 'switch-needs-single-checkbox',
                message: field.type === 'checkbox'
                    ? `"${field.name}" has options, so it is not one value to switch on or off: switch is ignored`
                    : `switch belongs to a single checkbox (@${field.name}: c[switch]), not a ${field.type} field: it is ignored`,
                severity: 'warning',
                field: field.name,
                ...(field.span && { span: field.span })
            })
        }
    }

    private reportComputations(fields: Field[]): void {
        const names = new Set(fields.map(field => field.name))
        for (const field of fields) {
            if (field.compute === undefined) continue
            const read = parseComputation(field.compute)
            const problems = 'error' in read
                ? [{ code: 'invalid-compute', message: `compute="${field.compute}" ${read.error}: it is numbers and fields with + - * / and parentheses` }]
                : read.fields.filter(name => !names.has(name) || name === field.name).map(name => ({
                    code: 'compute-unknown-field',
                    message: name === field.name
                        ? `compute reads "${name}", the field it computes`
                        : `compute reads "${name}", which is not a field of this form`,
                    related: name,
                }))
            for (const problem of problems) {
                this.diagnostics.push({ ...problem, severity: 'warning', field: field.name, ...(field.span && { span: field.span }) })
            }
        }
    }

    /**
     * Parse a condition string into a FieldCondition object
     * Supports: "field=value", "field!=value", "field", "!field"
     * @param conditionStr - The condition string to parse
     * @returns A FieldCondition object or null if invalid
     */
    private parseCondition(conditionStr: string): FieldCondition | null {
        if (!conditionStr || !conditionStr.trim()) return null

        const trimmed = conditionStr.trim()

        // A condition names a field the way a field is named — in any script, like the field itself.
        // Check for equality: field=value
        const equalMatch = trimmed.match(pattern(String.raw`^(${NAME})=(.+)$`))
        if (equalMatch) {
            return {
                field: equalMatch[1],
                operator: '=',
                value: equalMatch[2]
            }
        }

        // Check for inequality: field!=value
        const notEqualMatch = trimmed.match(pattern(String.raw`^(${NAME})!=(.+)$`))
        if (notEqualMatch) {
            return {
                field: notEqualMatch[1],
                operator: '!=',
                value: notEqualMatch[2]
            }
        }

        // Check for negation: !field (falsy check)
        if (trimmed.startsWith('!')) {
            const fieldName = trimmed.slice(1).trim()
            if (fieldName && isValidName(fieldName)) {
                return {
                    field: fieldName,
                    operator: 'falsy'
                }
            }
        }

        // Simple field name: field (truthy check)
        if (isValidName(trimmed)) {
            return {
                field: trimmed,
                operator: 'truthy'
            }
        }

        return null
    }

    /**
     * Parse action element syntax: @[action "label" attributes]
     * Examples: @[submit "Send Message"], @[button "Calculate" onclick="calc()"]
     * @param line - The line to parse
     * @returns A Field object representing the action element, or null if not matched
     */
    private parseActionElement(line: string): Field | null {
        // Pattern: @[action "label" attributes]
        // Examples: @[submit "Send Message"], @[reset "Clear"], @[button "Calculate" onclick="calc()"]
        const actionPattern = /^@\[(\w+)\s+"([^"]+)"([^\]]*)\]$/
        const match = line.match(actionPattern)
        
        if (!match) return null
        
        const [, action, label, attributesStr] = match
        
        // Validate action type
        const validActions = ['submit', 'reset', 'button', 'image']
        if (!validActions.includes(action)) {
            return null
        }
        
        // Parse additional attributes
        const attributes: Record<string, any> = {}
        if (attributesStr.trim()) {
            const attributePairs = this.parseAttributes(attributesStr.trim())
            Object.assign(attributes, attributePairs)
        }

        // The name the author gives (still the button's own name="…"), or one from the element's place
        // among the unnamed ones of its kind, so the same source always parses to the same names
        let fieldName: string
        if (typeof attributes.name === 'string' && isValidName(attributes.name)) {
            fieldName = attributes.name
        } else {
            const count = (this.actionCounts.get(action) ?? 0) + 1
            this.actionCounts.set(action, count)
            fieldName = `${action}_${count}`
        }
        
        // Create field object
        const field: Field = {
            name: fieldName,
            type: action === 'image' ? 'image' : 'button',
            label: label,
            attributes: {
                type: action,
                ...attributes
            }
        }
        
        // Special handling for image type
        if (action === 'image' && !attributes.src) {
            this.report('image-without-src', `The image button "${label}" has no src, so it shows no image`, 0, line.length, 'warning')
        }
        
        return field
    }

    private parseFormDeclaration(line: string): FormDeclaration | null {
        const trimmedLine = line.trim()
        
        // Match @form[attributes] pattern
        const match = trimmedLine.match(/^@form\[([^\]]*)\]\s*$/)
        if (!match) return null

        const attributesString = match[1]
        const attributes = this.parseAttributes(attributesString)
        
        // Generate or extract form ID
        const id = attributes.id || this.generateFormId()
        
        // Remove id from attributes if it was specified, as it's handled separately
        if (attributes.id) {
            delete attributes.id
        }
        
        return {
            id,
            attributes
        }
    }

    private generateFormId(): string {
        return `formdown-form-${this.formCounter++}`
    }

    /**
     * Declares a datalist for comma-separated suggestions written inline (`{a,b}` on a field one types
     * into), reusing the one already declared for the same text. Returns its id, or nothing when the
     * text holds no suggestion.
     */
    private declareDatalist(content: string): string | undefined {
        const options = content.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0)
        if (options.length === 0) return undefined
        const id = this.generateDatalistId(content)
        if (!this.datalistDeclarations.some(d => d.id === id)) {
            this.datalistDeclarations.push({ id, options })
        }
        return id
    }

    /**
     * Generate a datalist ID from content for automatic datalist creation
     * @param content - The content string (comma-separated options)
     * @returns A unique datalist ID
     */
    private generateDatalistId(content: string): string {
        // Create a simple hash from content to ensure uniqueness
        const normalized = content.toLowerCase().replace(/\s+/g, '').replace(/,/g, '-')
        const hash = normalized.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0)
            return a & a
        }, 0)
        return `datalist-${Math.abs(hash)}`
    }

    /**
     * Parse shorthand datalist declaration
     * Examples: @#countries: Korea,Japan,China,USA
     * @param line - The line to parse
     * @returns DatalistDeclaration object or null if not matched
     */
    private parseShorthandDatalist(line: string): DatalistDeclaration | null {
        const trimmedLine = line.trim()

        // Match @#id: options pattern
        const match = trimmedLine.match(/^@#([a-zA-Z_][a-zA-Z0-9_-]*)\s*:\s*(.+)$/)
        if (!match) return null

        const id = match[1]
        const optionsStr = match[2]

        // Parse options from comma-separated string
        const options = optionsStr.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0)

        if (options.length === 0) {
            this.reportLine('datalist-without-options', `Datalist "${id}" lists no options`, line)
            return null
        }

        return {
            id,
            options
        }
    }

    /**
     * Parse @datalist declaration
     * Examples: @datalist[id="countries" options="Korea,Japan,China,USA"]
     * @param line - The line to parse
     * @returns DatalistDeclaration object or null if not matched
     */
    private parseDatalistDeclaration(line: string): DatalistDeclaration | null {
        const trimmedLine = line.trim()
        
        // Match @datalist[attributes] pattern
        const match = trimmedLine.match(/^@datalist\[([^\]]*)\]\s*$/)
        if (!match) return null

        const attributesString = match[1]
        const attributes = this.parseAttributes(attributesString)
        
        // ID is required for datalist
        if (!attributes.id) {
            this.reportLine('datalist-without-id', 'A datalist declaration needs an id (@datalist[id="…" options="…"])', line)
            return null
        }
        
        // Options are required for datalist
        if (attributes.options === undefined) {
            this.reportLine('datalist-without-options', `Datalist "${attributes.id}" has no options attribute`, line)
            return null
        }
        
        // Parse options from comma-separated string
        const options = typeof attributes.options === 'string' 
            ? attributes.options.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0)
            : []
        
        if (options.length === 0) {
            this.reportLine('datalist-without-options', `Datalist "${attributes.id}" lists no options`, line)
            return null
        }
        
        return {
            id: attributes.id,
            options
        }
    }

    /**
     * Parse group declaration: ## [Group Label] or ## [Group Label collapsible] or ## [Group Label collapsed]
     * Generates a unique group ID from the label
     */
    private parseGroupDeclaration(line: string, position: number): GroupDeclaration | null {
        const trimmedLine = line.trim()

        // Match ## [Label] or ## [Label collapsible] or ## [Label collapsed]
        // Note: This is distinct from regular ## headings which don't have brackets
        const match = trimmedLine.match(/^##\s*\[([^\]]+)\]\s*$/)
        if (!match) return null

        const content = match[1].trim()

        // Check for collapsible/collapsed modifiers
        let label = content
        let collapsible = false
        let collapsed = false

        if (content.endsWith(' collapsed')) {
            label = content.slice(0, -' collapsed'.length).trim()
            collapsible = true
            collapsed = true
        } else if (content.endsWith(' collapsible')) {
            label = content.slice(0, -' collapsible'.length).trim()
            collapsible = true
        }

        // Generate unique ID from label (slugified)
        const id = 'formdown-group-' + label
            .toLowerCase()
            .replace(/[^a-z0-9가-힣]+/gi, '-')
            .replace(/^-+|-+$/g, '')

        return {
            id,
            label,
            position,
            collapsible: collapsible || undefined,
            collapsed: collapsed || undefined
        }
    }

    private getDefaultFormId(): string {
        if (!this.defaultFormCreated) {
            this.defaultFormCreated = true
            this.formDeclarations.push({
                id: 'formdown-form-default',
                attributes: {}
            })
            return 'formdown-form-default'
        }
        return 'formdown-form-default'
    }

    private associateFieldWithForm(field: Field): void {
        // If field already has explicit form attribute, validate it exists
        if (field.attributes?.form) {
            const formExists = this.formDeclarations.some(f => f.id === field.attributes!.form)
            if (!formExists) {
                this.diagnostics.push({
                    code: 'form-unknown',
                    message: `"${field.name}" names form "${String(field.attributes.form)}", which is not declared before it: it belongs to the current form instead`,
                    severity: 'warning',
                    field: field.name,
                    ...(field.span && { span: field.span })
                })
                field.attributes.form = this.currentFormId || this.getDefaultFormId()
            }
        } else {
            // Auto-associate with current form or create default
            if (this.currentFormId) {
                if (!field.attributes) field.attributes = {}
                field.attributes.form = this.currentFormId
            } else {
                if (!field.attributes) field.attributes = {}
                field.attributes.form = this.getDefaultFormId()
            }
        }

        // Associate with current group if one is active
        if (this.currentGroupId) {
            field.group = this.currentGroupId
        }
    }

    private parseTableBlock(lines: string[], startIndex: number): { fields: Field[], tableHtml: string, endIndex: number } | null {
        // The second line of a table is its separator (only |, -, : and spaces). Looked at first: collecting the lines
        // before it would read the rest of a run of `|` lines that is no table again from each of them.
        if (!/^\|[\s\-|:]+\|$/.test(lines[startIndex + 1]?.trim() ?? '')) {
            return null
        }

        const tableLines: string[] = []
        let currentIndex = startIndex

        // Collect all consecutive table lines
        while (currentIndex < lines.length && lines[currentIndex].trim().startsWith('|')) {
            tableLines.push(lines[currentIndex])
            currentIndex++
        }

        // Need at least 3 lines for a valid table (header | separator | data)
        if (tableLines.length < 3) {
            return null
        }

        // Parse table structure
        const fields: Field[] = []
        const headers = this.parseTableRow(tableLines[0])
        const dataRows: string[][] = []

        // Parse data rows and extract inline fields
        const tableLine = this.currentLine
        for (let i = 2; i < tableLines.length; i++) {
            this.currentLine = startIndex + i
            const row = this.parseTableRow(tableLines[i])
            const columns = this.tableCellColumns(tableLines[i])
            const processedRow: string[] = []

            row.forEach((cell, c) => {
                const { cleanedLine, inlineFields } = this.parseInlineFields(cell, columns[c] ?? 0)
                fields.push(...inlineFields)
                processedRow.push(cleanedLine)
            })

            dataRows.push(processedRow)
        }
        this.currentLine = tableLine

        // Generate table HTML
        const tableHtml = this.generateTableHtml(headers, dataRows)

        return {
            fields,
            tableHtml,
            endIndex: currentIndex - 1
        }
    }

    /** Column (0-based) where each trimmed cell of a table row starts. */
    private tableCellColumns(line: string): number[] {
        const columns: number[] = []
        const pipes: number[] = []
        for (let i = 0; i < line.length; i++) if (line[i] === '|') pipes.push(i)
        for (let k = 0; k + 1 < pipes.length; k++) {
            const raw = line.slice(pipes[k] + 1, pipes[k + 1])
            columns.push(pipes[k] + 1 + (raw.length - raw.trimStart().length))
        }
        // A row may omit the closing pipe
        const rest = line.slice(pipes[pipes.length - 1] + 1)
        if (pipes.length > 0 && rest.trim()) columns.push(pipes[pipes.length - 1] + 1 + (rest.length - rest.trimStart().length))
        return columns
    }

    private parseTableRow(line: string): string[] {
        // Remove leading/trailing pipes and split by pipe
        const trimmed = line.trim().replace(/^\||\|$/g, '')
        return trimmed.split('|').map(cell => cell.trim())
    }

    private generateTableHtml(headers: string[], dataRows: string[][]): string {
        const headerCells = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')
        const bodyRows = dataRows.map(row => {
            const cells = row.map(cell => `<td>${cell}</td>`).join('')
            return `<tr>${cells}</tr>`
        }).join('\n')

        return `<table class="formdown-table">
<thead>
<tr>${headerCells}</tr>
</thead>
<tbody>
${bodyRows}
</tbody>
</table>`
    }

}
