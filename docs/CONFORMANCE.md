# Conformance

What a Formdown field accepts, held against the HTML standard's
[constraint validation](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constraints), and what an
automatic accessibility check finds in the forms it draws. The rows below are the test: `packages/formdown-ui/browser/conformance.test.ts`
reads this page, draws each field in a browser, puts the value in and compares both columns.

## Values: the browser and `validateForm`

Two places judge a value. The browser judges what a person enters, while the form is on the page. `validateForm` in
`@formdown/core` judges data, with no page — it is what a server has. The last column is empty where they agree.

- **accepts** / **refuses** — the value is valid or not.
- **cannot hold** — the control never has the value: it drops it or cuts it as it is entered.

<!-- conformance:values -->
| Field | Value | Browser | `validateForm` | Difference |
|---|---|---|---|---|
| `[text required]` | *(empty)* | refuses | refuses | |
| `[text required]` | `   ` | accepts | refuses | Blank text is not an answer |
| `[text minlength=3]` | `ab` | refuses | refuses | |
| `[text maxlength=3]` | `abcd` | cannot hold | refuses | |
| `[text minlength=2]` | `😀` | accepts | refuses | The browser counts UTF-16 units (2), `validateForm` counts characters (1) |
| `[text pattern="[A-Z]{2}"]` | `AB` | accepts | accepts | |
| `[text pattern="[A-Z]{2}"]` | `ABC` | refuses | refuses | |
| `[textarea required]` | *(empty)* | refuses | refuses | |
| `[textarea minlength=3]` | `ab` | refuses | refuses | |
| `[password minlength=8]` | `short` | refuses | refuses | |
| `[email]` | `ann@example.com` | accepts | accepts | |
| `[email]` | `ann` | refuses | refuses | |
| `[email]` | `ann@localhost` | accepts | refuses | `validateForm` asks for a dot in the domain |
| `[url]` | `https://example.com` | accepts | accepts | |
| `[url]` | `example.com` | refuses | refuses | |
| `[tel]` | `+82 (2) 123-4567` | accepts | accepts | |
| `[tel]` | `call me` | accepts | refuses | The standard gives `tel` no format; `validateForm` takes digits, spaces and `+ - ( )` |
| `[number]` | `abc` | cannot hold | refuses | |
| `[number min=1 max=9]` | `0` | refuses | refuses | |
| `[number min=1 max=9]` | `10` | refuses | refuses | |
| `[number step=5]` | `7` | refuses | accepts | Not checked by `validateForm` |
| `[number]` | `1.5` | refuses | accepts | A number field without `step` takes whole numbers in the browser |
| `[range min=0 max=10]` | `11` | cannot hold | refuses | |
| `[date]` | `2028-02-29` | accepts | accepts | |
| `[date]` | `2026-02-30` | cannot hold | refuses | |
| `[date min="2026-01-01"]` | `2025-12-31` | refuses | refuses | |
| `[date max="2026-12-31"]` | `2027-01-01` | refuses | refuses | |
| `[time]` | `25:00` | cannot hold | accepts | Not checked by `validateForm` |
| `[time min="09:00"]` | `08:00` | refuses | accepts | Not checked by `validateForm` |
| `[datetime-local]` | `2026-02-30T10:00` | cannot hold | accepts | Not checked by `validateForm` |
| `[month min="2026-03"]` | `2026-02` | refuses | accepts | Not checked by `validateForm` |
| `[week min="2026-W10"]` | `2026-W09` | refuses | accepts | Not checked by `validateForm` |
| `[select required options="A,B"]` | *(empty)* | refuses | refuses | |
| `[select options="A,B"]` | `C` | cannot hold | accepts | `validateForm` refuses it with `offeredOnly` |
| `[radio required options="A,B"]` | *(empty)* | refuses | refuses | |
| `[checkbox required]` | *(empty)* | refuses | refuses | |
| `[checkbox required options="A,B"]` | *(empty)* | accepts | refuses | HTML has no «at least one» for a group of checkboxes |
<!-- /conformance:values -->

Month and week fields are plain text boxes in browsers that do not draw them (Firefox, Safari on the desktop), and there
the browser checks nothing. A `file` field's `accept` is a hint to the file chooser, not a constraint: the standard lets a
person choose any file, so check the type and the size where the file arrives.

The length limits judge only what a person types, never a value a script puts in; the `minlength` rows therefore check that
the control carries the limit.

A form with a required checkbox group is held to «at least one» by `validateForm` and `<formdown-ui>`'s `validate()`; the
browser has no such rule, and Formdown does not put `required` on one of the boxes, which would ask for that very box.

## Accessibility: what an automatic check covers

The same test draws one form with every field type — labels, descriptions, required marks, «other» choices, a switch — and
runs [axe](https://github.com/dequelabs/axe-core) over it in four states: as first drawn, with its errors shown, read-only,
and in the dark theme of [STYLING.md](STYLING.md). It finds nothing in any of them. That covers, among others: every
control has a name, descriptions and errors point at elements that exist, ARIA roles and states are ones the element may
have, and text has the contrast WCAG AA asks for with the default colors.

An automatic check sees only part of WCAG. It does **not** say whether

- a label or an error message makes sense — that is the form author's text;
- the order of the fields is a sensible one, or the keyboard reaches everything (`browser/select-filter.test.ts`
  tests the keys of the one control Formdown draws itself, the filter of a long select);
- a screen reader announces a form well. No screen reader has been run over these forms as part of this page;
- a color you set keeps its contrast. A field's outline is one the default theme leaves below the 3:1 that WCAG 1.4.11
  asks for: set `--formdown-input-border-color`;
- a control your page or a plugin defines is accessible.
