# @formdown/ui

Web component viewer for rendering Formdown forms.

Background article: [An input form defined in text](https://research.iyulab.com/en/technology/formdown/) ([한국어](https://research.iyulab.com/technology/formdown/))

## Installation

```bash
npm install @formdown/ui
```

## Usage

### HTML

```html
<script type="module">
  import '@formdown/ui'
</script>

<formdown-ui content="@name*: []
@email*: @[]
@submit: [submit label=&quot;Send&quot;]">
</formdown-ui>
```

### JavaScript

```typescript
import '@formdown/ui'

const viewer = document.querySelector('formdown-ui')
viewer.content = '@name*: []'
viewer.data = { name: 'Ada' }

viewer.addEventListener('form-submit', (event) => {
  console.log('Form data:', event.detail.formData)
})
```

A form held as fields rather than text is written with core's `formatFormdown` and given as `content`, so the same form draws, validates and shows suggestions the same way:

```typescript
import { formatFormdown } from '@formdown/core/format'

viewer.content = formatFormdown([{ name: 'title', type: 'text', required: true }, { name: 'public', type: 'checkbox', attributes: { switch: true } }])
```

## Properties

- `content` (string) - The Formdown content to render
- `data` (object) - Field values by name. Setting it fills the form; it follows what the user types, and holds the defaults the content writes (`value="…"`) until something else is put in
- `body-html` (`bodyHtml`) - What becomes of HTML written in the form's Markdown body: `trust` (default) renders it; `escape` shows it as text and drops the link of a Markdown link to a `javascript:`, `vbscript:` or `data:` address — for a form someone else wrote. The form's fields are drawn either way, without event handlers, `style` and such addresses when escaped
- `fieldStates` (object, property only) - What the host says about each field, by name: `{ suggestions?: string[], note?: string, decline?: string, label?: string }`. The first suggestion shows in the empty field in place of its placeholder; every suggestion is listed by the field as a button, beside the note. A button shows the option's name for a value the field's options name (`options="hw=Hardware"` → «Hardware»), and the value otherwise; it is `aria-pressed="true"` while the field holds that value. The buttons are a `role="group"` named «Suggestions for <label>», or `label` in the host's language. With `decline`, a button with that label follows the suggestions (styled as the `decline` part). Styled with `--formdown-ghost-color`, `--formdown-note-color`, `--formdown-suggestion-bg` and `--formdown-suggestion-border-color`.
- `choices` (object, property only) - Values the host offers for each field, by name: `[{ value, label?, description? }]` — the shape of an option the author writes as `value=Label` (`Choice` extends core's `FieldOption`) — options read from a server, values already settled elsewhere. A `description` says what the value means, in a sentence the host knows and the author's options do not carry: it is shown, as text, under the choice in a group (`part="choice-description"`) and, its first two lines, in a long select's list, as the option's `title` in a plain select, and under a select once the value is chosen (`part="chosen-description"`, named by the field's `aria-describedby`, hidden while the chosen value has none). A field one types into does not show it. A select or a radio or checkbox group lists them after its own options (the author's options stay as written, and a value the author already offers adds nothing); a field one types into lists them as it is typed in, through a `<datalist>`. Each added choice is marked `data-formdown-choice`. A value in the data that neither the author nor the host offers is still shown as an extra choice marked `data-formdown-unlisted`. Fields with an "other" choice and single checkboxes are left alone.
- `messages` (object, property only) - The sentences validation says, by rule, in place of the English ones: `{ required, minLength, maxLength, min, max, number, email, url, tel, date, dateMin, dateMax, pattern, option, single }`, each with `{label}`, `{min}` and `{max}` filled in. A rule left out keeps its default; a field's own `error-message` wins over them all. Korean ones: `import { messages } from '@formdown/core/messages/ko'`
- `words` (object, property only) - The words the form shows of its own, in place of the English ones: `{ other, otherOption, otherPlaceholder }` — the «other» choice of a field that takes a value it does not offer, its option in a select (`{label}` filled in, default `{label} (please specify)`) and the placeholder of the box that takes the value. A word left out keeps its default; a field's own `other-label` wins for `other`. Korean ones: `import { words } from '@formdown/core/words/ko'`
- `filter-select-above` (`filterSelectAbove`, number, default `20`) - A single-choice select with more options than this — the author's or the host's `choices` — becomes a combobox: a text field that narrows the options by their labels as one types (case and accents of composed or decomposed text alike, anywhere in the label), and a list of the matches to choose from with the mouse or ↑ ↓ Enter, Esc to put the chosen label back. The select stays the field: its `name`, value and `input`/`change` events are as before, it keeps its place in the form unseen and out of the tab order (marked `data-formdown-filtered`), and focus that reaches it goes on to the combobox. The combobox has no `name`, so it is never part of the data; text that names no option changes nothing. A select with an "other" choice is left alone. `Infinity` keeps every select as it is. Styled as the select (`part="input select-input"`), the list with the form's colors
- `readonly` (boolean, default `false`) - The form shows its values and takes no change — for a form already answered, drawn again. Every field stays focusable and is read out: a field one types into is read-only (a long select's combobox too, its list not opening), a radio, checkbox, file or colour field ignores the click that would change it, a select keeps only its chosen option choosable (each such choice is said to be unavailable — `aria-disabled` — while it keeps its focus and is read with its value: Chromium does not expose `aria-readonly` on them), a range is disabled, and the buttons of the host's offered values are off. So no `formdown-change`, `formdown-data-update`, `formdown-suggestion-pick`, `formdown-suggestion-decline` or `formdown-file-pick` is fired, and a change that gets through anyway is put back. The host still sets the values through `data`. Set back to `false`, the form is as it was, the author's own `readonly` and `disabled` included

## Methods

- `validate()` - Validates the current values against what each field declares (`required`, length, range, format, `pattern` — as core's `validateForm`): `{ isValid, errors }`. Each field that broke a rule shows its sentences under it (`part="field-error"`, styled with `--formdown-error-color`) and is marked `aria-invalid="true"`, pointing at them with `aria-describedby`. From then on that field is checked again as its value changes: once it passes, its error goes. Fields not yet shown an error are not told before the host validates again
- `getSchema()` - The parsed field schema, or `null` before content is rendered
- `reset()` - Restores the fields' default values
- `isDirty()` - Whether any value differs from its default

## Events

All events bubble.

- `form-submit` - Fired when a form is submitted (its submit button, Enter, `requestSubmit()`) and passes validation. A form that fails is not submitted and shows its errors
  - `detail.formData` - Field values by name
  - `detail.formId` - The `id` of the submitted form
  - Cancelable: `preventDefault()` keeps the browser from submitting. The browser submits only a form that declares an `action` (`@form[action=...]`); without one the page stays where it is. Inline fields are part of the browser's submission too
- `formdown-change` - Fired when a field's value changes
  - `detail.fieldName` - Field name
  - `detail.value` - Field value
  - `detail.formData` - All field values
- `formdown-data-update` - Fired with every change, carrying all values
  - `detail.formData` - All field values
- `validation-error` - Fired when a field fails validation
  - `detail.field` - Field name
  - `detail.errors` - The errors
- `formdown-suggestion-pick` - Fired when an offered value (see `fieldStates`) is picked. The value is not put in the field: set it through `data` if the host takes it
  - `detail.field` - Field name
  - `detail.value` - The value picked
- `formdown-suggestion-decline` - Fired when the offered values are declined (see `fieldStates.decline`). Nothing in the form changes: the host decides what declining means
  - `detail.field` - Field name
- `formdown-file-pick` - Fired when files are chosen in a file field (`[file]`). The form keeps no value for them — a browser gives only a made-up path — so the host stores the files and sets the field's value through `data` if it keeps one
  - `detail.field` - Field name
  - `detail.files` - The `File` objects chosen

## Features

- Real-time form rendering
- Form validation
- Custom styling support
- Responsive design
- Accessibility features

## Documentation

For complete documentation, visit the [Formdown documentation](https://github.com/iyulab/formdown).

## License

MIT
