# Core Architecture Guide

This document describes the core architecture of @formdown/core and how it fulfills its role as the foundational parsing and generation engine.

## Overview

@formdown/core serves as the central parsing and generation engine for the Formdown ecosystem. It provides three primary functions:

1. **formdown → html**: Parse Formdown syntax and generate HTML forms
2. **formdown → get-schema**: Extract structured schema from Formdown content  
3. **Extension system**: Provide hooks and plugins for external customization

## Core Components

### 1. Parser (`FormdownParser`)

The parser is responsible for converting Formdown syntax into structured data.

```typescript
import { FormdownParser } from '@formdown/core'

const parser = new FormdownParser()
const result = parser.parseFormdown('@name: [text required]')
// Returns: { markdown: string, forms: Field[] }
```

The parser finds a document's front matter and keeps it out of the fields, but reads its YAML values only when given a reader, so that `@formdown/core/parser` does not carry a YAML implementation for forms that have no front matter. Give it `yamlFrontMatter` to read them as `parseFormdown()` does:

```typescript
import { FormdownParser } from '@formdown/core/parser'
import { yamlFrontMatter } from '@formdown/core/front-matter'

const parser = new FormdownParser({ frontMatter: yamlFrontMatter })
```

Without a reader, `frontMatter.data` is empty and a `front-matter-unread` warning says the values were not read. A reader is any `(raw, span) => { data, diagnostics }` (`FrontMatterReader`). `parseFormdown()`, `generateFormHTML()`, `getSchema()` and `FormManager` use `yamlFrontMatter`.

**Key Features:**
- Standard syntax support: `@field_name: [type attributes]`
- Shorthand syntax support: `@field_name*: @[]` 
- Inline field support: `___@field_name[type]`
- Smart label generation from field names
- Comprehensive attribute parsing

### 2. Generator (`FormdownGenerator`)

The generator converts parsed Formdown content into HTML forms.

```typescript
import { FormdownGenerator } from '@formdown/core'

const generator = new FormdownGenerator()
const html = generator.generateHTML(parsedContent)
// Returns: Complete HTML with forms and markdown content
```

**Key Features:**
- Semantic HTML5 form generation
- Accessibility features (ARIA labels, roles)
- Support for all HTML5 input types
- Complex field types (select, radio, checkbox with options)
- Inline field rendering
- Markdown content preservation

### 3. Schema Extractor (`SchemaExtractor`)

The schema extractor provides structured metadata about form fields.

```typescript
import { getSchema } from '@formdown/core'

const schema = getSchema('@name: [text required minlength=2]')
// Returns: { name: { type: 'text', required: true, validation: { minlength: 2 } } }
```

**Key Features:**
- Field type and properties extraction
- Validation rules extraction
- Position and layout information
- HTML attributes separation

## Extension System

The extension system allows external packages and users to customize parsing and generation. Parsing and generation always run through the default extension manager (`getDefaultExtensionManager()`); hooks apply once `initializeExtensions()` has run. See the [Extension System Guide](./EXTENSION_SYSTEM.md).

### Hook System

Parsing and generation run six hooks, each receiving `(context, value)` and returning a replacement value (or `undefined` to keep it):

- `pre-parse`: the source text, before parsing begins
- `field-parse`: each parsed field
- `post-parse`: the parse result
- `pre-generate`: the parse result, before HTML generation
- `field-render`: each field's HTML
- `post-generate`: the whole HTML

`field-validate` and `error-handle` are also hook names, but only run when called with `executeHooks`.

```typescript
import { initializeExtensions, registerHook } from '@formdown/core'

await initializeExtensions()

registerHook({
  name: 'field-parse',
  priority: 1,
  handler: (context, field) => ({ ...field, placeholder: field.placeholder ?? field.label })
})
```

### Plugin System

Plugins provide a structured way to extend functionality:

```typescript
import { initializeExtensions, registerPlugin } from '@formdown/core'

const customPlugin = {
  metadata: {
    name: 'custom-plugin',
    version: '1.0.0'
  },
  fieldTypes: [{
    type: 'phone-us',
    parser: (line, context) => /* a Field for lines like `@name: [phone-us]`, otherwise null */ null,
    generator: (field, context) => '<input type="tel" ...>'
  }],
  hooks: [/* hooks as above */]
}

await initializeExtensions()
await registerPlugin(customPlugin)
```

## API Design

### Functional API (Recommended)

```typescript
import { parseFormdown, generateFormHTML, getSchema } from '@formdown/core'

// Parse formdown to structured data
const parsed = parseFormdown(formdownContent)

// Generate HTML from parsed content  
const html = generateFormHTML(parsed)

// Extract schema for metadata
const schema = getSchema(formdownContent)
```

### HTML Written in the Body

The Markdown around the fields may contain HTML, and by default it is rendered as written, as CommonMark does. For a form someone else wrote (read from a shared folder, sent by a user), pass `html: 'escape'`: HTML in the body is shown as text, and a Markdown link or image to a `javascript:`, `vbscript:` or `data:` address keeps its text and loses its link. The form's own fields are generated either way; in an escaped form they lose event handlers (`on…`), `style`, `srcdoc` and addresses of those kinds, and so does `@form`. Its `action` to another site stays: whether to submit is the host's choice.

```typescript
const html = generateFormHTML(formdownContent, { html: 'escape' })
const manager = new FormManager({ html: 'escape' }) // or per render: manager.render({ html: 'escape' })
```

`formdown-ui` takes the same choice as its `body-html` attribute (`bodyHtml` property).

### Source Positions and Lossless Editing

Every parsed field carries `span`, its location in the original text. Offsets are 0-based character offsets into the source exactly as given (CRLF included); `line` and `column` are 1-based. Diagnostics and front matter carry spans too. Fields are listed in source order.

```typescript
const source = 'Name: ___@name'
const [field] = parseFormdown(source).forms
source.slice(field.span.start, field.span.end) // '___@name'
```

Two functions change a document without disturbing anything else in it:

```typescript
import { applyEdits, updateFrontMatter, setFieldAttribute } from '@formdown/core'

// Replace ranges of the original text; edits may come in any order but must not overlap
applyEdits(source, [{ start: field.span.start, end: field.span.end, text: '___@full_name' }])

// Fill in a document: set (or with undefined, remove) front matter keys.
// Front matter values override field values, so this records what a user entered.
const filled = updateFrontMatter(formSource, { symptom: 'Freezes on save', code: '007' })

// Author a form: set one attribute of a field (true = bare flag, false/undefined = remove).
const edited = setFieldAttribute(formSource, 'status', 'options', 'Open,In progress,Closed')
```

`updateFrontMatter` creates front matter when there is none, keeps other keys, their order and comments, uses the document's line ending, keeps a byte order mark in front, and quotes strings that YAML would otherwise read as numbers or booleans. Text outside the front matter, the whole body included, is unchanged byte for byte. Inside the front matter the YAML is written back by the `yaml` library, so spacing and quoting of untouched values may be normalized. It throws when the existing front matter is not a valid YAML mapping rather than overwrite it.

`authoringCompletion(source, caret)` tells a source editor what to insert as a person types: after `Name: ___` it returns `{ text: '@', caret: 1 }`, so the field's name can follow; after `@status: ` at the start of an otherwise empty line, `{ text: '[]', caret: 1 }`, with the caret between the brackets for the type. It returns `null` everywhere else — for a line of underscores alone, which Markdown reads as a rule, and in front matter, fenced code blocks and inline code.

`setFieldAttribute` changes one attribute of the field with that name and nothing else: the rest of the field — its label, required marker, type and other attributes — and the rest of the source stay as they were. Options written in braces after the name (`@priority{Low,High}: r[]`) are edited in the braces; an inline field without brackets (`___@name`) is given them. It throws when the source has no field of that name.

To read a document's front matter without parsing its fields — for example the values of many documents at once — use `readFrontMatter`. It returns the same `frontMatter` that `parseFormdown` reports, with the diagnostics for YAML it cannot read, or `null` when the source does not start with front matter:

```typescript
import { readFrontMatter } from '@formdown/core'

const values = readFrontMatter(documentSource)?.frontMatter.data ?? {}
```

`findFrontMatter(source)` finds the block — its `raw` text, `span` and `lineCount` — without reading the YAML.

### Writing Fields as Text

A host that holds a form as data — fields a tool or a model produced — writes it as Formdown with `formatFormdown` rather than knowing the syntax itself. Each field becomes a block field line, and parsing the text gives the same fields back: a label the parentheses cannot hold is written as `label="…"`, text values are quoted, numbers and booleans are bare, conditions and relations are written as their syntax.

```typescript
import { formatFormdown } from '@formdown/core/format'

const source = formatFormdown([
    { name: 'title', type: 'text', required: true, pattern: '^.{3,}$', attributes: { message: 'At least three characters' } },
    { name: 'priority', type: 'select', options: [{ value: 'low' }, { value: 'high', label: 'High (urgent)' }] },
    { name: 'public', type: 'checkbox', attributes: { switch: true } },
])
// @title: [text required pattern="^.{3,}$" message="At least three characters"]
// @priority: [select options="low,high=High (urgent)"]
// @public: [checkbox switch]
```

A field takes the shape of a parsed `Field` (`FieldInput`); `formatField(field)` writes one. Only fields are written — form, datalist and group declarations and the Markdown around them are not, and an action element (`@[submit "Send"]`) is refused. A value that is not text, a number or a boolean throws: put it in front matter.

### Class-based API (Advanced)

```typescript
import { FormdownParser, FormdownGenerator, SchemaExtractor } from '@formdown/core'

const parser = new FormdownParser({ preserveMarkdown: true })
const generator = new FormdownGenerator()
const extractor = new SchemaExtractor()
```

## Architecture Principles

### 1. Separation of Concerns

Each component has a single, well-defined responsibility:
- **Parser**: Syntax analysis and structure extraction
- **Generator**: HTML rendering and formatting
- **Schema Extractor**: Metadata extraction and validation rules
- **Extension Manager**: Plugin coordination and hook execution

### 2. Extensibility

The core is designed to be extended without modification:
- Hook system for behavior customization
- Plugin system for feature additions
- Type-safe APIs for third-party development
- Event system for inter-plugin communication

### 3. Performance

Optimized for real-world usage:
- Efficient parsing for large forms (100+ fields in <1 second)
- Lazy loading of extensions
- Minimal memory footprint
- Streaming-friendly architecture

### 4. Type Safety

Full TypeScript support throughout:
- Comprehensive type definitions
- Generic interfaces for extensions
- Runtime type validation
- IntelliSense support for plugin development

## Usage Patterns

### Basic Form Processing

```typescript
// 1. Parse formdown content
const content = `
# Contact Form
@name: [text required]
@email: [email required]
@message: [textarea rows=5]
`

// 2. Generate HTML
const parsed = parseFormdown(content)
const html = generateFormHTML(parsed)

// 3. Extract schema for validation
const schema = getSchema(content)
```

### Extension Development

```typescript
// 1. Create plugin
const myPlugin = {
  metadata: { name: 'my-plugin', version: '1.0.0' },
  fieldTypes: [/* custom field types */],
  hooks: [/* custom hooks */]
}

// 2. Initialize the extension system and register the plugin
await initializeExtensions()
await registerPlugin(myPlugin)

// 3. Use enhanced functionality
const result = parseFormdown('@custom_field: [my-type]')
```

### Integration with UI Frameworks

```typescript
// For React, Vue, etc.
function FormRenderer({ formdownContent }) {
  const parsed = parseFormdown(formdownContent)
  const schema = getSchema(formdownContent)
  
  // Use schema for client-side validation
  // Use parsed.forms for custom rendering
  // Use generateFormHTML for fallback
}
```

## Testing Strategy

The core includes comprehensive test coverage:

- **Unit Tests**: Individual component testing
- **Integration Tests**: Extension system testing  
- **Performance Tests**: Large form processing
- **Architecture Tests**: Core API compliance
- **Error Handling Tests**: Edge case coverage

Current test coverage: 213 tests (100% passing)

## Best Practices

### For Core Users

1. Use the functional API for simplicity
2. Extract schema for client-side validation
3. Leverage the extension system for customization
4. Follow semantic HTML practices

### For Extension Developers

1. Use TypeScript for type safety
2. Implement proper error handling
3. Follow hook priority conventions
4. Provide comprehensive metadata
5. Test plugin lifecycle thoroughly

## Migration Guide

### From v0.1.x to v0.2.x

The extension system is now fully integrated. Existing code continues to work, but new projects should leverage the extension capabilities:

```typescript
// Old approach (still supported)
const parsed = parseFormdown(content)

// With extensions: initialize the default extension manager first
await initializeExtensions()
const parsed = parseFormdown(content) // registered hooks now apply
```

## Future Roadmap

Planned improvements for the core architecture:

1. **Streaming Parser**: Support for large documents
2. **Worker Support**: Background processing capabilities  
3. **WASM Integration**: Performance optimizations
4. **Schema Validation**: Runtime schema validation
5. **Incremental Parsing**: Real-time editor support

---

For more detailed examples, see:
- [Extension System Guide](./EXTENSION_SYSTEM.md)
- [Extension Examples](./EXTENSION_EXAMPLES.md)