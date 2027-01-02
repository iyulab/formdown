# Changelog

All notable changes to the `@formdown/*` packages. The packages share one version.

## Unreleased

### Added

- A condition can give several values, separated by commas: `visible-if="status=Repairing,Repaired"` holds for either, `!=` for neither. `\,` is a comma in a value. A condition whose whole text is one value with a comma in it still holds for that value.
- The diagnostic `condition-cycle` reports fields that are shown or hidden by each other in a circle.

### Changed

- **Conditions read a hidden field as blank.** A field shown for the answer of a field that is hidden now stayed on screen, and was asked for by `validateForm`, because the hidden field keeps its value. It is now hidden along with it, and `required-if`, `enabled-if` and `disabled-if` read the same. The data is left as it was. `conditionState`, which looks at one field alone, reads the data it is given: use `conditionStates` for a form.

### Fixed

- `data` on `<formdown-ui>` left out the defaults the content writes until the reader edited the form, though the fields showed them. It now holds what the fields show.
- A form with very many fields took time that grew with the square of their number, so a short text of `___@` repeated kept a page or a server busy for seconds (32,000 characters: 6 s). It now grows with the length of the text (0.3 s). The same for many lines that start with `|` and are no table.
- **`validateForm` took a list or an object in a field that holds one value**, for data that did not come from the form (an API, a file, a language model). `['a']` passed as a number, a text and a choice, and a `min` read it as 0. A number, email, URL, phone or date field now says its own sentence, and the others say the new rule `single` («Please enter a single value»; `messages` takes it). A checkbox group, a file field and a `select` with `multiple` take a list as before, and an empty list still counts as no value.

## 0.32.2

### Fixed

- A long `description` of a choice pushed the other choices out of a long select's list. The list now shows its first two lines; the whole is under the select once the value is chosen, with its line breaks kept (they were run together).

## 0.32.1

### Security

- **A form someone else wrote could run a script through the name of an attribute, also with `html: 'escape'`.** Values were escaped, but an attribute written without a value put its name into the HTML as it stood. A name HTML does not allow is now left out of the form, in either mode, and reported as the new diagnostic `invalid-attribute-name`. The name of a custom property (`--tone`) is letters, digits, `-` and `_`. Every earlier version is affected: update if your page draws forms other people write.

### Fixed

- A required field named like something every object has (`constructor`, `toString`) passed validation while empty, and a condition or a `compute` naming one read that instead of the form's data.
- A field named `__proto__` disappeared from the schema without a word. It is now reported as `invalid-field-name`, since no form data can hold a value under it.

## 0.32.0

### Added

- `docs/CONFORMANCE.md` — each field type held against HTML's constraint validation, value by value, and what an automatic accessibility check finds in a form with every type. The page is its own test.
- `docs/COMPARISON.md` — one business form written in Formdown, JSON Forms, SurveyJS and Form.io, and the same submissions checked by each.
- `validateForm(data, schema, { offeredOnly: true })` refuses a value a `select`, `radio` or `checkbox` field does not offer, for data that comes from outside the form; its sentence is the new `option` in `messages`. Off by default — a value saved before its option was renamed stays valid.
- `computedData(data, schema)` works every `compute` field out again, whatever was sent for it, so a server does not have to trust the page's number. `computations(schema)` and `unofferedValues(value, field)` are exported beside it.
- The diagnostic `text-after-field`: text after the closing bracket of a block field, which belongs to no field and is not shown, is reported instead of being dropped without a word. When it is another field — a framework joined the lines of a form into one, and only the first field was left — `fix` puts it on its own line. A note that starts with `//` or `#` is not reported.

### Removed

- `FormManager`'s `form-submit` event, which it declared and never fired — a form manager does not submit. `<formdown-ui>`'s `form-submit` is the submission event.

### Fixed

- **What a form's author writes about looks is kept under a strict content security policy.** A field's `width` and `span`, a form's `gap`, `columns` and `label-width`, `--*` properties and `style` were drawn as `style` attributes, which a page without `'unsafe-inline'` in `style-src` drops. `<formdown-ui>` sets them as properties. HTML made with `generateFormHTML` still carries the attributes; its new option `styleAttribute` names another one for a page like that to set by script. HTML written in the body keeps its own `style`.
- An error message in `<formdown-ui>` and in the editor's preview is shown as text. It was read as HTML.
- **`<formdown-ui>` shows and submits the default a field writes.** `value="…"`, and a value from front matter, was drawn and then cleared, so the field stood empty and the browser submitted nothing for it, while `form-submit` and `validate()` still counted it. Data the host sets wins over it, an empty value included.
- A checkbox group's default (`value="a,b"`) is the list of its choices in the form's data, as a chosen group is; it was the text. `[checkbox checked]` is a turned-on box there.
- A value for a `file` field, in the content or in `data`, no longer stops `<formdown-ui>` from filling in the fields after it. A page cannot choose a file, and the browser threw.
- A file chosen in a `file` field of `<formdown-ui>` stays chosen while other fields are edited. The next edit anywhere in the form dropped it. `reset()` clears it.
- The CDN examples load `standalone.js` with `type="module"`. It is a module, so without it the browser refused the script and no form appeared.
- `<formdown-ui>` fires `form-submit`, as documented. A form submitted by its submit button, Enter or `requestSubmit()` is validated first: one that fails is not submitted and shows its errors; one that passes fires `form-submit` with `detail.formData` and `detail.formId`, and the event is cancelable. Where the content declares several forms, only the submitted form's fields are validated, show errors and are in `detail.formData` — another form's empty required field does not block it. The browser submits the form only when the form declares an `action` and the event is not cancelled — before, the event never fired and every submission left the page.
- Inline fields are part of the browser's submission of their form, under their names, as block fields are (one turned off by a condition is left out, as a disabled control is). They were silently missing from it. The syntax guide now says what an inline field is: text one types into, so a typed one (`date`, `number`, …) is checked by `validate()` but offers no picker — write a block field for that.
- The form made for fields when none is declared no longer carries `action="."` and `method="GET"`, which no one wrote. `generateFormHTML` renders it as `<form hidden id="formdown-form-default"></form>`; on its own, such a form submits to the page itself (the browser's default) instead of the page's folder.
- Radio groups and checkbox groups are part of the browser's submission of their form. Their inputs did not say which form they belong to, so what was chosen was silently missing from it.
- A required checkbox group no longer has `required` on its first box — in HTML that asks for that very box, not for any one of the group. `validate()` asks for at least one, as before.
- The default error color is `#dc2626` (was `#ef4444`): error text on the default background had a contrast of 3.8:1, below the 4.5:1 of WCAG AA. `--formdown-error-color` still sets it.
- `validateForm` refuses a `date` that does not exist, such as `2026-02-30`.
- The React, Vue, Angular and Svelte examples pass the form as a string in `content`. Written between the tags of a template, as they were, the form lost its line breaks and showed its first field only.

## 0.31.2

### Security

- A form drawn with `html: 'escape'` (`body-html="escape"`) could still run a script from its fields: an event handler written as an attribute (`onfocus="…"`) reached the page. In such a form, event handlers, `style`, `srcdoc` and `javascript:`, `vbscript:` or `data:` addresses are now left out of fields and form declarations, and a layout value (`width`, `span`, `columns`, `--*`) that carries more than one declaration is dropped. A Markdown link whose scheme is hidden behind character references loses its link too.
- In any form, the label and type of a button, the address and text of an image field, a range's value, and the ids of forms and datalists are escaped. They were written into the HTML as they were, so `@[button "<b>Go</b>"]` now shows its markup as text, as other labels do.

### Fixed

- `$&`, `$'` and the like in a label, placeholder or value were read as parts of a replacement and pulled in the text around the field. They are kept as written.

## 0.31.1

### Fixed

- A read-only form makes a page-defined control read-only when its property is spelled `readonly`, the attribute's way, not only `readOnly`. Such a control was disabled instead: its value showed, but it could not take focus.

## 0.31.0

### Added

- `<formdown-ui>`'s `readonly` — a form that shows its values and takes no change, for a form already answered and drawn again. Each field stays focusable and is read out, and nothing a person does changes it: fields one types into are read-only, a choice ignores the click that would change it, a select keeps only its chosen option choosable, a long select's combobox does not open, a range is disabled and the offered values' buttons are off. No change, data-update, suggestion or file-pick event is fired. The host still sets the values through `data`; turned off, the form is as it was, what the author declared included.

## 0.30.1

### Fixed

- A field's "other" choice works in `<formdown-ui>`. Text typed beside it never reached the data in a radio or checkbox group (in a select it arrived as a field of its own, `<name>_other`), a value the field does not offer showed nothing as chosen, and a field with no value showed "other" as chosen. The typed text is now the field's value, reported as its own edit; typing chooses the choice; a value the field does not offer is shown there; and the choice is chosen while empty only when the person chose it. A checkbox group holding several such values shows the further ones as extra choices. The text box follows the field's disabled state. A host that read `<name>_other` from a select's data reads the field itself.
- `generateFormHTML` renders a value the field does not offer in its "other" choice, chosen and with the text filled in — it was left out.

## 0.30.0

### Added

- `words` — the words a form shows of its own, in place of the English ones: `other` (the «other» choice of a field that takes a value it does not offer), `otherOption` (its option in a select, `{label}` filled in — was always «… (please specify)») and `otherPlaceholder` (the placeholder of the box that takes the value — was always «Please specify...»). Given to `generateFormHTML(…, { words })`, `FormManager` (made with them, or per `render`) or `<formdown-ui>`'s `words`; a word left out keeps its English one, and a field's own `other-label` still wins for `other`. `@formdown/core/words/ko` holds Korean ones. `FormWords` and `defaultWords` are exported.

## 0.29.1

### Fixed

- A field the author declared `disabled` stays disabled when it also has conditions. `<formdown-ui>` wrote every conditional field's state from its conditions alone, so a `disabled` field with only `visible-if` or `required-if` — or with an `enabled-if` that held — became editable. A condition now only disables a control further, and one it disabled returns to the state the markup declared. A custom control and an inline field follow the same rule.
- A select shows its value while it has focus when the host's `choices` change. `<formdown-ui>` puts values back into every field but the focused one, so the cursor of a field being typed in stays put — and a select had the same exemption though it has no cursor. A browser chooses the first option of a one-line select with none chosen as soon as an option is inserted, and another one when the chosen option is removed, so a focused select whose choices changed showed a choice its data did not have: the first one where nothing was chosen, or a neighbour of a value the host stopped offering. A focused select now gets its value back like any other field.

## 0.29.0

### Added

- `--formdown-input-border-color` outlines a field (input, select, textarea and an inline field) apart from `--formdown-border-color`, which also draws sections, tables, code blocks and a long select's list. A non-text contrast of 3:1 against the form's background (WCAG 1.4.11) is asked of a field's outline, not of a section's line, and one color could not be both. Unset, a field's outline follows `--formdown-border-color` as before.

## 0.28.0

### Added

- A host choice can say what its value means: `choices` takes `{ value, label?, description? }`. The sentence shows under the choice in a radio or checkbox group (`part="choice-description"`) and in a long select's list (the filter still reads the label only), as the option's `title` in a plain select, and under a select once the value is chosen (`part="chosen-description"`, added to the field's `aria-describedby`, hidden while the chosen value has none). It is set as text, never markup. An author's options are unchanged — the grammar has no description, and an author's option with the same value as a host choice stays as written. Types: `Choice` is now an interface extending `FieldOption` with `description?: string`.

### Fixed

- Clearing a field's validation error takes back only the error's own id from `aria-describedby`. It used to put back the value from before the error was shown, so an id another part of the form added in between (an unread value, a chosen choice's description) was lost, and one taken away in between came back pointing at nothing.
- A long select shown as a filter input says what is said of the select after it is drawn — an error found by `validate()`, `aria-invalid`, a description, a field disabled or made required. The input copied these only when the form was drawn, so a screen reader reaching it heard nothing of an error found later.

## 0.27.0

### Added

- A number field's input carries its own part, `number-input`, next to `input` and `text-input`, so a host can style it apart from the other text-like inputs (`formdown-ui::part(number-input)`). Types: markup only, nothing is removed.

### Fixed

- A number field in a right-to-left page reads left to right. A native number input takes the page as its paragraph direction, so `-1234.5` showed as `1234.5-`; the input is now `direction: ltr` with `text-align: end` (the digits keep the page's start edge) in a right-to-left context. A left-to-right page is unchanged. Text fields stay right to left.

## 0.26.1

### Fixed

- A key typed right after moving into a field is kept. A field selects its value once focus settles, so typing replaces it; a key typed before then — by a quick hand or an automated tool — was selected by that and replaced by the next one. The selection is now skipped once something was typed. Text fields, inline fields and the filter of a long select list.

## 0.26.0

### Added

- `suggest:together=<group>` names fields settled together — an industry and an occupation, a class and its detail. Where one open field of the group has no suggestion, a host shows none for the others either. It is carried in `field.suggest.together` and the schema's `suggest`, and written back by `formatField` / `formatFormdown`. A group no other field shares (`suggest-together-alone`), an empty name (`suggest-invalid`) and a group on an observed field (`suggest-together-on-observed`) are reported and left out.

## 0.25.0

### Added

- How each field stands under its conditions, read beside the data: `conditionStates(schema, data)` in `@formdown/core`, `getConditionStates()` on `FormManager` and on `<formdown-ui>` — `{ visible, enabled, required }` for every field by name. The data keeps a hidden field's value, so this is what tells a field hidden by a condition from one left blank, and a value kept in a field that is hidden now from an answer.

### Fixed

- A file field (`[file]`) no longer puts a made-up path in the data. `<formdown-ui>` took the browser's `C:\fakepath\…` as the field's value, and `FormManager` took the file's name; a host saving the data stored text that named no stored file. The data now keeps whatever the host sets for the field, and `<formdown-ui>` hands the chosen files to the host in a new `formdown-file-pick` event.

- `getSchema()` describes a name used by more than one field as the field where the name first appears. The last one replaced it — its type, label and position — while the parser reports each occurrence after the first as the duplicate (`duplicate-field-name`).

## 0.24.0

### Added

- A radio or checkbox option's label is the `option-label` part, so a host can style it with `::part(option-label)`.
- `fieldStates`: an offered value of a choice field shows the option's name (`hw=Hardware` → «Hardware»), not its value; each offered value says whether the field holds it now (`aria-pressed`); and the offered values are a group named for the field (`role="group"`, «Suggestions for <label>», or `FieldState.label` in the host's language).
- `error-message="…"` in a form is the field's own sentence (`field.errorMessage`, kept in the schema and written back by `formatField` / `formatFormdown`). It was kept as a plain attribute, so a sentence written in the form never reached `validate()`.
- `<formdown-ui>` binds a form-associated custom element (`static formAssociated = true`) with a field's `name` as that field's control — the platform's contract for a control of one's own, such as a design system's date picker a field-type plugin draws. Its `value` is read on `input` / `change` and written from the form's data; `focusField()`, the error marks after `validate()` and the field's conditions (`disabled` / `required` attributes) reach it. One defined after the form is drawn is bound when it is defined. Before, such a control was drawn but its value never reached the data.

### Changed

- **Breaking:** a field's own sentence (`errorMessage`) is said for whichever rule its value breaks first, once, instead of only for `required`; `ConstraintField.requiredMessage` (and `ValidationManager`'s `requiredMessage`) says the required sentence alone, and `patternMessage` still wins for `pattern`.
- **Breaking:** the generator no longer draws a field's `errorMessage` up front (`<div class="formdown-field-error" role="alert">` named by `aria-describedby`): it was shown — and announced — on a form nobody had checked. `<formdown-ui>` draws it by the field after `validate()`.

### Fixed

- What a person presses to tick or pick — an option's label, a single checkbox's or switch's label — is at least 24 px tall (WCAG 2.2 SC 2.5.8); a one-line option was 17–19 px. The label row has the height; the checkbox and radio glyphs keep the browser's size.
- `@formdown/ui` and `@formdown/editor` no longer carry their own copy of Lit's `ReactiveElement`. `lit/decorators.js` was inlined into `dist/index.es.js` / `index.umd.js` (only `lit` itself was kept external), so importing either package under Node failed with `ReferenceError: HTMLElement is not defined`, and in a browser the decorators ran on a second Lit base next to the page's. Every `lit/*` and `@lit/*` import path now stays external.

## 0.23.0

### Added

- Suggestion attributes: `suggest:role` (`judged` · `observed`), `suggest:policy` (`offer` · `confirm` · `off`), `suggest:evidence`, `suggest:parent`, `suggest:coarse` and `suggest:must-catch` say how a host that suggests values should treat a field. The parser checks them and moves them from the field's `attributes` into `field.suggest` (`{ role, policy, evidence, parent, coarse, mustCatch }`); the schema carries `suggest`, and `formatField` / `formatFormdown` write it back. A name that is not one of these, a value that cannot be read, a `parent` that is not a field, a `must-catch` value that is not an option, and a suggesting policy on an observed field are reported (`suggest-unknown`, `suggest-invalid`, `suggest-parent-unknown`, `suggest-must-catch-unlisted`, `suggest-policy-on-observed`) and left out.

- `<formdown-ui>` draws validation errors: after `validate()`, each field that broke a rule shows its sentences under it (`part="field-error"`), is marked `aria-invalid="true"` and points at them with `aria-describedby`; as its value changes it is checked again, and its error goes once it passes.
- Validation sentences in the host's language: `messages` on `<formdown-ui>`, `validateForm(data, schema, { messages })`, and a Korean table at `@formdown/core/messages/ko`. Each rule (`required`, `minLength`, `maxLength`, `min`, `max`, `number`, `email`, `url`, `tel`, `date`, `dateMin`, `dateMax`, `pattern`) can be replaced, with `{label}`, `{min}` and `{max}` filled in.
- `constraintErrors(value, field, messages?)` checks one value against a field's declaration and says which rules it broke; `typedData(data, schema)` gives the values with number fields as numbers (a field keeps the text typed, so `"0.50"` stays as written while it is typed).

### Changed

- **Breaking:** one set of validation rules and sentences: `validateForm`, `ValidationManager` and `FieldProcessor.validateFieldValue` now give the same answer for the same value. `FieldProcessor`'s required sentence is `Field is required` (was `This field is required`); `ValidationManager` reports one `constraints` rule whose errors carry the broken rule as their `code` (`required`, `maxLength`, `email`, …) instead of `required` / `length` / `email_format` / `number_format` / `date_format` / `phone_format` / `url_format` / `pattern`. Date bounds are said as written (`Date must be on or before 2026-12-31`), not in the runtime's locale.
- **Breaking:** `pattern` matches the whole value, as the HTML `pattern` attribute does (`[0-9]{3}` no longer passes `1234`).
- **Breaking:** a required number field holding `0` counts as filled (it counted as missing).

### Fixed

- `validate()` (`<formdown-ui>`, `FormManager`, `validateForm`) checked only `required`: `minlength`, `maxlength`, `min`, `max`, `pattern` and the format of `email`, `url`, `number`, `tel` and `date` were drawn on the field but never checked, so a value breaking them was valid. They are now checked.
- `suggest:*` attributes no longer reach the rendered control. They were drawn as HTML attributes, so `<select suggest:role="judged">` — and a `role=` written that way would have been read as the control's ARIA role.

## 0.22.0

### Changed

- **Breaking:** `FormdownParser` no longer carries a YAML implementation. It still recognizes a front matter block and keeps it out of the fields, but reads its values only when given a reader: `new FormdownParser({ frontMatter: yamlFrontMatter })`, with `yamlFrontMatter` from `@formdown/core/front-matter` (or `@formdown/core`). Without one, the result's `frontMatter.data` is empty and a `front-matter-unread` warning says the values were not read. This takes `@formdown/core/parser` from about 43 KB to about 13 KB gzipped for forms that do not use front matter. `parseFormdown()`, `generateFormHTML()`, `getSchema()` and `FormManager` read front matter as before. To keep the old behavior where you construct the parser yourself, pass `frontMatter: yamlFrontMatter`.

- **Breaking:** the `toggle` field type is gone. It came from the built-in extension plugin, so `@a: [toggle]` read as a text field until the extension system was initialized, and the same document parsed differently depending on it. An on/off switch is now part of the grammar: write `@a: c[switch]` (or `[checkbox switch]`). The built-in `formdown-core` plugin adds no field types.

### Added

- A switch: `@notify: c[switch]` is a single checkbox shown as an on/off switch. Its value is a boolean like any single checkbox's; it renders as `<input type="checkbox" switch role="switch">`, the schema marks it `switch: true`, and `formdown-ui` draws it as a track and knob in every browser (`--formdown-switch-on-color`, `--formdown-switch-off-color`, `--formdown-switch-knob-color`). `switch` on a checkbox with options or on another type is reported (`switch-needs-single-checkbox`) and ignored.
- Fields held as data can be written as Formdown: `formatFormdown(fields)` (and `formatField(field)`, from `@formdown/core/format` or `@formdown/core`) writes one block field per field, and parsing the text gives the same fields back — labels, options with labels, the "other" choice, values, conditions, relations and attributes included. A host whose form is JSON gives `<formdown-ui>` the text it writes, rather than writing the syntax itself. A value that is not text, a number or a boolean, an action element and an attribute name the syntax cannot hold throw instead of being written as something else.
- `findFrontMatter(source)` finds the front matter block (`raw`, `span`, `lineCount`) without reading its YAML; `FrontMatterReader` is the type of a reader, for hosts that read front matter another way.
- `getSchema()` also takes content that is already parsed, and does not parse it again. `FormManager` uses this, so it parses a form once instead of twice.

### Fixed

- The same source always parses to the same action element names. A button without a name was given a random one (`submit_5o91m0qhw`), different on every parse; it is now named by its `name="…"`, or else by its kind and its place among the unnamed ones (`submit_1`, `submit_2`). An image button without `src` is reported as a diagnostic (`image-without-src`) instead of on the console.
- Problems in the source the parser used to write to the console are diagnostics, where a host and the editor's problem list see them: a field naming a form that is not declared before it (`form-unknown`), and a datalist declaration without an id or options (`datalist-without-id`, `datalist-without-options`).
- A field's schema entry carries the record it names: `getSchema('@customer -> Customer: [select]').customer.relation` is `{ target: 'Customer', type: 'fk' }` (`'many-to-many'` for `<->`). The parser read the relation, but the schema dropped it, so a host reading only the schema could not tell a reference from a plain choice.

## 0.21.0

### Added

- A field may be worked out from other fields' numbers: `@amount: [number compute="quantity * price"]` — numbers and field names with `+ - * /` and parentheses, never evaluated as code. `formdown-ui` keeps it read-only and sets it as the fields it reads change, in the same `formdown-change`; it is empty while one of them holds no number. A value given with the data is kept until a field it reads changes. The core exports `parseComputation`; the schema carries `compute`; an expression that cannot be read or reads a field the form does not have is a diagnostic (`invalid-compute`, `compute-unknown-field`).

## 0.20.0

### Added

- A field may say how to fill it: `@amount: [number description="In won, tax included"]`. The description is shown under the field (`part="description"`, `--formdown-description-color` in `formdown-ui`), named by the field's `aria-describedby`, and carried into the form's schema. The attribute is no longer passed on to the control.

### Fixed

- A field's label is text, as an option's and a group's are: markup written in it — `@name(<b>Name</b>): [text]`, `label="…"` — shows as written instead of being rendered. Only checkbox text was escaped before, so a form from someone else could put HTML into the page through a label even with `body-html: escape`. Descriptions and error messages are text too.

## 0.19.1

### Fixed

- A field's label may hold parentheses of its own: `@address(Address (street, city)): [text]`. Such a line was not read as a field at all — the label ended at the first closing parenthesis — and showed as text with an `unrecognized-field` diagnostic. Labels on paper forms are often written this way. The same holds for shorthand, relation, inline and bracketless fields, and for the authoring completion of `[]`.

## 0.19.0

### Added

- `formdown-ui`: a select with many options can be narrowed by typing. Past `filter-select-above` options (default 20) — a host's `choices` can make a select that long — a single-choice select becomes a combobox (WAI-ARIA combobox with a listbox popup) that filters its options by their labels; choosing one sets the select, which stays the field with its name, value and events. `Infinity` keeps the native select.

## 0.18.1

### Fixed

- A relation's target may be spelled as hosts spell their identifiers — starting with a digit, with `-` or `.` inside (`@shop -> food-business: [select]`). It was read with the field-name grammar, so such a line was not a field at all and showed as text.

## 0.18.0

### Added

- `unrecognized-field` carries a `fix` for a shorthand line with its braces after the colon: `@browser: r{Chrome,Firefox}[]` → `@browser{Chrome,Firefox}: r[]`.

### Fixed

- `formdown-ui`: when an offered value or the decline button is drawn away and focus goes back to its field, the field keeps its value with the caret at its end, as `focusField` leaves it. It selected the whole value, as a person moving into the field does, so the next key typed replaced what had just been taken.

## 0.17.0

### Added

- `Diagnostic.fix`: text that, put in place of the diagnostic's `span`, makes the source what it looks meant to be, when the parser can tell — for an editor's quick fix. `unrecognized-field` carries one for a field written without its brackets.

### Fixed

- A field written without its brackets — `@due: date`, `@kind: select options="a,b"` — is reported as `unrecognized-field`, with how to write it (`@due: [date]`). It was left as text without a word. A line of text that only starts like one (`@kim: text me later`) is not reported.

## 0.16.0

### Added

- A choice for HTML written in a form's Markdown body: `generateFormHTML(content, { html: 'escape' })`, `new FormManager({ html: 'escape' })` or `render({ html: 'escape' })`, and `formdown-ui`'s `body-html` attribute. With `escape`, such HTML is shown as text and a Markdown link or image to a `javascript:`, `vbscript:` or `data:` address keeps its text without the link — for forms someone else wrote. The default, `trust`, renders it as before.

### Fixed

- A checkbox group given its value as a list (as data from front matter carries it) is checked from the list as it is. It was turned into text and split at commas again, so a value containing a comma (`\,`, since 0.15.0) checked the options named by its pieces instead, or showed the pieces as unlisted values.

## 0.15.0

### Added

- An option can store a value apart from the text shown for it: `value=Label`, in `options="…"`, in braces (`@kind{hw=Hardware,sw=Software}: s[]`) and in inline fields. The value is what the field holds; the label is what is shown, so it can be reworded without changing saved values. The split is at the first `=` — a label may contain `=`, a value may not — and an option without one is read as before.
- A backslash keeps a character in its option: `\,` is a comma inside an option, `\=` an `=` inside a value, `\\` a backslash. `formatOptions` writes the same escapes, so what it writes reads back unchanged.
- `parseOption`, `parseOptionList`, `optionLabel` and `formatOptions` from `@formdown/core`: read and write option lists the way the parser does.
- `getSchema()` carries an "other" choice's text as `otherLabel`.
- Diagnostic `unrecognized-field` — a line shaped like a field (`@name…: …[…]`) that the parser does not read, which became text with no field and no word (`@browser: r{Chrome,Firefox}[]` — the braces go after the name). A warning on the field it names; it says so when braces come after the colon.
- `Diagnostic.related`: another name a problem involves — for `condition-unknown-field`, the name the condition gives that no field has, so a tool can say it in its own words without reading the message.
- Diagnostics `invalid-condition` — a `visible-if`, `hidden-if`, `enabled-if`, `disabled-if` or `required-if` whose value is not a condition, which left the field unconditional without a word — and `condition-unknown-field` — a condition naming a field the form does not have. Both are warnings on the field they are about.

### Changed

- **Breaking**: `Field.options` and `FieldSchema.options` are `FieldOption[]` — `{ value, label? }` — not `string[]`. Read `option.value` where you read the string — including code that turned options into strings with `String(…)`, which still compiles and now yields `"[object Object]"` — and `optionLabel(option)` for the text shown. `<formdown-ui>`'s `Choice` is the same type. An option written with `=` in it (`a=b`) is now a value and a label; to show `=` in an option, give it a value first (`eq=a=b`).
- **Breaking**: a field type's `validator` is called by `validateForm()` — and so by `<formdown-ui>`'s `validate()` — for every field of the type that can be filled in, after the required check. It is `(value, field) => string[]`: the messages of the errors it finds, given the field's schema entry and its `name`. It was `(field, value) => ValidationRule[]`, and nothing called it. The registry's `validateField(field, value)` is `validate(value, field)`.

### Removed

Field type members that nothing read — every one was reachable only by calling the field type registry yourself:

| Removed | Instead |
|---|---|
| `FieldTypePlugin.schemaGenerator`, the registry's `generateFieldSchema()` | `getSchema()` builds the field's entry from the `Field` your `parser` returns. The member returned a JSON Schema fragment, which is not what `getSchema()` returns. |
| `FieldTypePlugin.dataProcessor`, the `FieldDataProcessor` type, the registry's `processFieldData()` and `validateFieldData()` | A field's value is what its control reports, read like the core field it is built from (a single checkbox with `value="true"` reports a boolean). Check a value's format in `validator`. |
| `FieldTypePlugin.clientScript`, the registry's `getAllScripts()` and `getScriptsForTypes()`, `typesWithScripts` in its `getStats()` | Markup a component or `innerHTML` inserts runs no script, and a page's content security policy may forbid inline script anyway. Give the markup the behavior itself. |

### Fixed

- An inline choice field read `*` and `*(text)` in its braces as options (`Pay by ___@pay{Card,Cash,*}: r[]` offered a choice named `*`); they add the "other" choice, as they do everywhere else.
- An inline field one types into with options in braces (`City: ___@city{Seoul,Busan}: []`) pointed at a datalist that was never written; it gets the datalist.
- The site's syntax pages showed syntax the parser does not read — options in `r{…}[]` after the colon (the field was dropped), `|` between options, `options="us:United States"` for values, `{…=Pro}` for a default, type markers `***[]`, `tel:[]`, `date:[]`, `time:[]`, `http://[]` and `v[]`, `(…)` and `[x,y,z]` option shortcuts, and `@name{…}*: []`. They show what works: options in braces after the name, commas, `value=Label`, `value="…"` for a default, the markers `?`, `%`, `d`, `t` and `&`, and `@name*{…}: []`. A test now parses every field line in the documentation's examples and fails on one the parser does not read.
- `<formdown-ui>` drew its form before the extension system had registered its plugins, and did not draw it again once they were: a `[toggle]` field showed as a text input. It now draws once they are registered, and `updateComplete` waits for that.
- A `toggle` reported `["on"]` or `[]`, like a group of checkboxes. It carries value `"true"` like a single checkbox and reports `true` or `false`, and shows a boolean it is given.
- A `toggle` kept `aria-checked="false"` after it was turned on, so assistive technology heard it as off. It no longer writes `aria-checked`: the checkbox's own state is what is read.
- `<formdown-ui>` applies the `styles` of the plugin field types its form holds; a `toggle` was drawn as a bare checkbox beside an empty track.
- A field type whose markup draws the field itself — a `<div>` whose classes include `formdown-field` — gets no second label. Only `class="formdown-field"` exactly counted, so a container with a class of its own, the built-in `toggle`'s included, was labelled twice.
- `@formdown/editor` shows the problems with the source under the source, in `edit` mode too; they were in the preview column, which `edit` mode hides.
- `@formdown/editor`'s fields and problems panel follow `content` set from outside, such as a page switching examples; they kept describing the content it was connected with until something was typed. A check that finishes after a newer one no longer replaces its result, and the editor parses nothing before the extension system has registered its plugins.

- `@formdown/editor` lists Formdown's own diagnostics — a field name used twice, a condition naming a field that does not exist, a malformed attribute — in its problems panel, with the line they are on, before the messages of `field-validate` hooks. The panel showed hook messages only, and drew each as "[object Object]".
- `@formdown/editor` no longer reports "Extension system must be initialized before use" as a problem with the source when the content is checked before the extension system is initialized.
- `FormManager.createPreviewTemplate()` returns the parse diagnostics in `errors`; it returned an empty list.

## 0.14.0

### Removed

Parts of the extension API that nothing used — declared, stored, but never consulted by parsing, rendering or validation:

- `Plugin.validators`, `Plugin.renderers`, `Plugin.themes` and their types `ValidationPlugin`, `RendererPlugin`, `ThemePlugin`; `getExtensionStats()` no longer lists `validators`, `renderers` and `themes`.
- The exported `textFieldPlugin`, `emailFieldPlugin`, `selectFieldPlugin`, `requiredValidator`, `patternValidator` and `lengthValidator` (no longer part of the built-in plugin since 0.13.1). Formdown parses and renders these field types itself.
- `HookContext.parseResult`, which was never set, and the `async` option of `ExtensionOptions`, which was never read.
- `@formdown/ui`: `uiExtensionSupport`, `UIExtensionSupport` and the `UIPlugin` type. `@formdown/editor`: `editorExtensionSupport`, `EditorExtensionSupport` and the `EditorPlugin` type. They wrapped the core functions — use `registerPlugin`, `registerHook`, `executeHooks` and `getExtensionStats` from `@formdown/core` — and their `components` and `editor` plugin members were never read. Both components still initialize the extension system when they connect, and registered `field-render` and `field-validate` hooks that did nothing; they no longer register those.

### Fixed

- An extension manager can be initialized again after `destroy()`. It failed with "Field type 'toggle' is already registered", since destroying left the field types in their registry; it also dropped the manager's own error reporting for good.
- `registerPlugin()` rejects a plugin whose field type is already registered (or that names one type twice) before registering any of it. Its hooks used to be registered first and stayed active.
- A field type whose `parser` or `generator` throws no longer breaks `parseFormdown()` or `generateFormHTML()`: the error is reported — a `field-type-error` diagnostic, or a console warning when rendering — and Formdown handles the field itself.
- Hook events (`hook-registered`, `hook-executed`, `hook-error`, …) reach listeners as `{ type, data, timestamp }` with the hook's details in `data`, like plugin events. They were wrapped twice (`event.data.data`).
- An inline field's `<span>` no longer carries a `form` attribute, which a span cannot have; it names its form in `data-form`.

## 0.13.1

### Fixed

- `@formdown/ui` and `@formdown/editor` initialize the extension system as they connect, and initialization registered built-in `text`, `email`, `select` and `range` field types that replaced Formdown's own parsing and rendering of those fields. On every page using the components, such fields were drawn without the `form` attribute that ties them to the form (and without `part`, `autocomplete` and the label made from the field name), their option values and placeholders were written into the markup unescaped, and range fields got a second label. The built-in plugin now adds only the `toggle` type; fields of the other types render the same whether or not the extension system is initialized. The `range` and `toggle` plugin types escape the attribute values they write.

## 0.13.0

### Removed

- `parseFormFields()` and `FormdownParser.parse()`, deprecated since 0.7.0. Use `parseFormdown()` (or `new FormdownParser().parseFormdown()`): `parseFormFields(input).fields` becomes `parseFormdown(input).forms`.
- `generateFormHTML()` no longer accepts the `{ fields, errors }` result of the removed functions; pass the source text or the result of `parseFormdown()`. Given that shape it used to fail.
- `extensionManager`, the default extension manager exported as an object. Use `getDefaultExtensionManager()`, which returns the same instance: `extensionManager.getStats()` becomes `getDefaultExtensionManager().getStats()`.
- `registerFormdownUI()` and `registerFormdownEditor()`, which did nothing: importing `@formdown/ui` or `@formdown/editor` registers its element.
- The `--theme-*` custom properties. Use the `--formdown-*` names: `--theme-bg-primary` → `--formdown-bg-primary`, `--theme-bg-secondary` → `--formdown-bg-secondary`, `--theme-text-primary` → `--formdown-text-primary`, `--theme-text-secondary` → `--formdown-text-secondary`, `--theme-border` → `--formdown-border-color`, `--theme-accent` → `--formdown-accent-color`, `--theme-error` → `--formdown-error-color`, `--theme-error-bg` → `--formdown-error-bg`.

### Changed

- `@formdown/ui` reads each `--formdown-*` property where it is used, with its default beside it, instead of declaring them all on the element. They can be set on any ancestor — `:root` themes every form on the page — as well as on `formdown-ui`; a value on the element still wins. A property derived from another (`--formdown-section-border-color` from `--formdown-border-color`, say) follows it from wherever it is set.
- `@formdown/editor` is themed by the same `--formdown-*` properties as the form, and `--formdown-error-bg` for its error panel.

### Fixed

- `initializeExtensions(options)` configures the default extension manager, the one parsing and generation run through. It used to initialize a separate manager with those options and leave the default one uninitialized. Plugins and hooks registered on the earlier default manager are not carried over, so pass options before registering anything.
- Initializing an extension manager from two places at once — a form and an editor on one page — failed with "Field type 'text' is already registered". The second call now waits for the first.

## 0.12.4

### Fixed

- Once `@formdown/editor` had set up its extension support, every later parse on the page failed with "e.split is not a function" — the editor registered `pre-parse` and `post-parse` hooks that handed back the hook context in place of the value. The editor no longer registers them, and `@formdown/core` now treats a transforming hook that returns a different kind of value (an object where a string was expected, say) as a failing hook: it is reported as a `hook-error` diagnostic and the value it was given is kept.

## 0.12.3

### Fixed

- Every package ships the license text (`LICENSE`) in its tarball. The license sat at the repository root only, so the published packages carried their license as a name in `package.json` without its text.

## 0.12.2

### Fixed

- `@formdown/ui` shows a value a date, time, number, range or color field cannot hold — "next week" in a date field, "1,000" in a number field — beside the field, instead of an empty field. The browser drops such a value from the input, while the form's data keeps it and reports it unchanged; now the person sees it too. The input is marked `data-formdown-unread` and described by the shown value (`.formdown-unread`, `part="unread-value"`), which gives way once the field is given a value of its own.

## 0.12.1

### Fixed

- `@formdown/ui` `focusField(name)` puts the caret at the end of the field's value instead of selecting it, so a host returning a person to the field they were writing in (after a save, say) does not have the next keystroke replace the value. A person moving into a field still gets its value selected.

## 0.12.0

### Added

- `@formdown/ui` `choices` property: values the host offers for each field, `{ value, label? }`. Selects and radio or checkbox groups list them after their own options; fields one types into list them through a `<datalist>`. Added choices are marked `data-formdown-choice`, and a value the host offers is no longer shown as one nobody offers.
- `@formdown/ui` `focusField(name?)`: focuses a field — for a choice group its chosen option — or with no name the first field a person can reach, skipping fields a condition hides or turns off. Answers whether a field took focus, so a host can put the cursor in a new form, or back in the field being worked on after drawing the form again.
- `@formdown/core` `duplicate-field-name` diagnostics carry the field's name (`field`) and the `span` of the occurrence reported, so an editor can point at it. `Diagnostic` has an optional `field` for problems about a field.

### Changed

- `@formdown/ui` inline text fields grow with their value up to the width of the line, instead of stopping at 200px and truncating short values.

## 0.11.0

### Added

- `@formdown/ui` applies `visible-if`, `hidden-if`, `enabled-if`, `disabled-if` and `required-if` as values change. A hidden or disabled field keeps its value.
- `@formdown/core` `conditionState(conditions, data)` and `conditionHolds(condition, data)`: what a field's conditions make of it for a form's values.

### Changed

- `@formdown/core` `validateForm` asks for a field its `required-if` makes required, and no longer asks for one its conditions hide or disable.

### Fixed

- A condition naming a field outside ASCII (`visible-if="구분=법인"`) was dropped by the parser; it names fields the way fields are named.

## 0.10.2

### Fixed

- A select, radio group or checkbox group given a value its options do not offer — from front matter or data written elsewhere, or saved before an option was renamed — shows that value as an extra choice after the offered ones, chosen and marked `data-formdown-unlisted`. It rendered as an empty choice, so the value could not be seen, and nothing in the field could be chosen to keep it. `@formdown/core` renders such values with the source; `@formdown/ui` also adds them when they arrive as `data` later. Fields with an "other" choice are unchanged.

## 0.10.1

### Fixed

- `@formdown/ui` shows an inline field's value from its start once focus leaves it. A value longer than the field stayed scrolled to where typing ended, with its first characters cut off.
- `@formdown/ui` hands focus back to a field when the offered value or the decline button that held focus is drawn away — picking or declining a suggestion no longer leaves focus on the page, where keyboard input stops reaching the form.

## 0.10.0

### Added

- `@formdown/editor` completes a field as it is typed into the source, with `authoringCompletion` from `@formdown/core`: `@` after three underscores that follow other text on the line, `[]` after `@name: ` at the start of a line. One undo takes the completion away.

### Changed

- `@formdown/editor` `createFormdownEditor(container, options)` takes the element's own properties — `content`, `mode`, `placeholder`, `header`, `toolbar` — and returns a typed `FormdownEditor`. The `showPreview` and `showToolbar` options it took before set properties the element does not have, and did nothing.
- `@formdown/editor` `formdown-data-update` carries `detail.formData`, as `<formdown-ui>`'s does. It carried the values as `detail` itself.
- `@formdown/editor` builds `@formdown/core` and `@formdown/ui` as dependencies of its module, not into it.

### Fixed

- `@formdown/ui` reports a field's value only when it changed. Leaving a field as it was — a blur, or the change event after the input that already reported the value — fired `formdown-change` and `formdown-data-update` again, so a host could not tell looking at a field from editing it; a field removed while it held focus reported its blur after it was gone.
- `@formdown/editor` registers the `<formdown-ui>` its preview draws. Imported without `@formdown/ui`, the preview stayed at "Loading form preview..." — only the standalone bundle worked.

### Removed

- `@formdown/core` no longer exports `createFormdownUI`, `createFormdownEditor`, `createWebComponent` or `ComponentLifecycle`. The first two made elements that `@formdown/core` does not define; use `createFormdownUI` from `@formdown/ui` and `createFormdownEditor` from `@formdown/editor`, which register them.
- `@formdown/editor`'s hand-written `types.d.ts`, which described properties the element no longer had; its types come from the source.

## 0.9.0

### Added

- `@formdown/core` `authoringCompletion(source, caret)`: what completes a field a person has just started writing in a source editor — `@` after three underscores that follow other text on the line (`Name: ___` → `Name: ___@`), `[]` with the caret inside after `@name: ` at the start of an otherwise empty line — or `null`. A line of underscores alone (a Markdown rule), front matter, fenced code blocks and inline code are left alone.

### Fixed

- `@formdown/ui` and `@formdown/editor` no longer name `dist/standalone.umd.js` as the `require` entry of `./standalone`. The standalone bundle is built as an ES module only and that file never existed; `require('@formdown/ui/standalone')` failed to resolve it.

## 0.8.1

### Fixed

- `@formdown/ui` and `@formdown/editor` ship their type declarations. Both packages named `dist/index.d.ts` as their types, but the build never wrote it, so a TypeScript consumer importing from them (`import type { FieldStates } from '@formdown/ui'`) got no types.

## 0.8.0

### Added

- `@formdown/core` `setFieldAttribute(source, field, key, value)`: sets or removes one attribute of a field, found by name, leaving the rest of the source byte for byte — for authoring tools that edit a form's source, such as changing a select's options. Options written in braces after the name are edited there.

- `@formdown/ui` `fieldStates` takes `decline`: the label of a button, drawn after the offered values, that says none of them is wanted. Clicking it fires `formdown-suggestion-decline` with `{ field }`; the form is left as it is.

### Fixed

- A block field with the required marker and a type named in its brackets (`@status*: [select options="Open,Closed"]`, `@tone(Tone)*: [radio …]`) is that type, with its options. It was read as a text field with a `select` attribute, and its options were lost.

## 0.7.0

### Added

- `@formdown/ui` `fieldStates`: a host can say, per field, which values it offers and give a short note. The first offered value shows in the empty field in place of its placeholder, every offered value is listed by the field as a button, and an offered option of a radio or checkbox group is marked. Picking one fires `formdown-suggestion-pick` with `{ field, value }`; the value goes into the field only when the host sets it through `data`.

### Fixed

- `@formdown/ui` draws checkboxes and radio buttons in `--formdown-accent-color`, as it already did for focused inputs; they were left in the browser's default color whatever the theme.
- `@formdown/ui` inline fields take their background, border and focus ring from the theme (`--formdown-bg-secondary`, `--formdown-border-color`, `--formdown-input-focus-ring`); they were drawn in fixed light colors, so an empty inline field stood out as a light box in a dark theme.

### Removed

- `@formdown/ui` `<formdown-ui>` no longer declares `submitText` (`submit-text`), `showSubmitButton` (`show-submit-button`), `formId` (`form-id`) or `selectOnFocus` (`select-on-focus`). None of them changed what was drawn; a submit button comes from the content (`@submit: [submit label="…"]`). `createFormdownUI` in `@formdown/ui` takes only `content`, and in `@formdown/core` only `container` and `content`.

### Documentation

- The `@formdown/ui` README lists the element's actual properties, methods and events (`form-submit` with `detail.formData`, `formdown-change`, `formdown-data-update`, `validation-error`), and its examples use the current syntax.

## 0.6.0

### Added

- `readFrontMatter(source)` is exported from `@formdown/core`: a document's front matter — the same `frontMatter` `parseFormdown` reports, with its diagnostics — without parsing the fields. Reading only the front matter of many documents is several times faster than parsing each one in full.

## 0.5.1

### Documentation

- The label rule for field names is stated as it behaves: one rule for every script — underscores and camelCase boundaries become spaces and letters with case are capitalized (`naïve` → "Naïve"); scripts without case keep their characters (`재현_절차` → "재현 절차"). It previously said non-ASCII names were used unchanged.

### Fixed

- **Inline fields show their value.** An inline field (`___@title`) bound to a front matter key, or written with `value="…"`, rendered its label instead of its value. Inline fields are now rendered by the generator like block fields — from the final field — so they show the bound value, HTML-escaped, and the `field-render` hook applies to them. `parseFormdown().markdown` holds a field placeholder where it used to hold finished markup.
- An inline field's label is HTML-escaped when it is shown in place of a value; it used to be inserted as markup.
- **Checkbox and radio values in `<formdown-ui>`.** Values given through `data` or `setFormData()` are shown the way the generator renders them: a single checkbox is checked by `true` or `"true"` and unchecked by anything else, a checkbox-group option is checked when the value (a list, or one text) names it, and only the radio whose value matches is checked. `setFormData()` used to check a checkbox for any non-empty text, `"false"` included, and to check the first radio of a group whatever the value; `data` ignored a checkbox value given as text.

## 0.5.0

### Breaking changes

- **Quoted attribute values are strings.** `data-code="007"` is `"007"` and `aria-hidden="true"` is `"true"`, and both are rendered as written. Previously quoted values that looked like numbers or booleans were converted, which dropped `spellcheck="false"` from the markup, rendered `aria-hidden="true"` as a bare `aria-hidden`, and turned `"007"` into `7`. Write a value unquoted (`min=0`, `data-open=false`) to get a number or boolean.
- **Backslashes in quoted values**: `\"`, `\'` and `\\` are escapes; any other backslash is kept. `pattern="\d{5}"` is the regular expression `\d{5}`, and `pattern="\\d{5}"` is now also `\d{5}` (it was `\\d{5}`).
- **`FieldProcessor.setFieldValue` is removed** (it was scheduled for removal in 0.4). Use `computeValueSetting`.
- **Node.js 20 or later** is required.

### Added

- **Front matter.** A leading YAML block (`---` … `---` or `...`) is returned as `frontMatter` (`data`, `raw`, `span`) instead of being rendered as a heading. Keys that match a field name become that field's `value`, overriding a `value` written in the field.
- **Diagnostics.** `parseFormdown()` returns `diagnostics` with a code, severity, message and source span: `invalid-field-name`, `duplicate-field-name`, `unterminated-attributes`, `unterminated-quoted-value`, `front-matter-invalid-yaml`, `front-matter-not-mapping`, `hook-error`. Input that used to fall through to plain text silently is now reported.
- **Unicode field names**: `___@증상`, `@名前: [text]`, `___@naïve`.
- **Source spans.** Every field has `span` (0-based offsets into the original text, 1-based line and column).
- **Lossless editing.** `applyEdits(source, edits)` replaces ranges of the original text; `updateFrontMatter(source, changes)` sets or removes front matter keys, creating front matter when needed, and leaves the rest of the document byte for byte unchanged.
- **Extension hooks run.** `pre-parse`, `field-parse`, `post-parse`, `pre-generate`, `field-render` and `post-generate` are now called during parsing and generation (they were declared but never called). `ExtensionManager.transformSync()` and `unregisterHook()`.
- **Relations.** Block fields accept `-> Target` (foreign key) and `<-> Target` (many-to-many); the field gets `relation`.
- Attribute names may contain characters such as `:` and `.` (`x:note`, `data.v`).

### Fixed

- Field syntax inside fenced code blocks and inline code spans is left as text. It used to become a field, with markup injected into the code.
- An escaped quote in a quoted value (`value="He said \"stop\""`) no longer cuts the value short, and a quoted value may contain `]`.
- Attribute values are HTML-escaped when rendered. A value containing a double quote used to break the element.
- A second inline field that shares a name with an earlier one is kept (and reported) instead of being dropped.
- Inline fields on one line are listed in source order.
- An empty quoted value (`placeholder=""`) is kept.

### Deprecated

- `parseFormFields()` and `FormdownParser.parse()`: use `parseFormdown()`.

### Changed

- New dependency: `yaml` (front matter). The standalone and bundled builds of `@formdown/ui` and `@formdown/editor` include it and grow by about 45 KB gzipped.
- Toolchain: marked 18, TypeScript 6, Vite 8, jsdom 30.
