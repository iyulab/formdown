# The same form in four tools

One business form — a purchase request — written for Formdown, [JSON Forms](https://jsonforms.io),
[SurveyJS](https://surveyjs.io/form-library) and [Form.io](https://github.com/formio/core), and its submissions checked without a page, as a
server has to. The tools differ too much in kind for a ranking. This shows what one form costs to write and what each
tool then does with it, the cells where Formdown is behind included.

The form has nine fields: text, a choice of three departments, a quantity of at least 1, a price, an **amount worked out**
from the two, a budget choice, a **reason asked for only when the purchase is not planned**, and a date.

Measured on 27 December 2026 with `@formdown/core` (this repository), `@jsonforms/core` 3.9.0 with `ajv` 8.21.0, `survey-core` 3.5.0
and `@formio/core` 2.9.4. The definitions, the submissions and the script are in [comparison/](comparison/).

## Writing it

| | Formdown | JSON Forms | SurveyJS | Form.io |
|---|---|---|---|---|
| Written as | Markdown-like text | JSON Schema and a UI schema | JSON | JSON |
| Length, characters without indentation | 420 | 675 + 667 | 892 | 1,451 |
| A field on a condition | `visible-if`, `required-if` | a rule in the UI schema, and `if`/`then` in the schema | `visibleIf` | `conditional` |
| A worked-out value | `compute="quantity * unit_price"` | not in the definition; the app's code | an `expression` question | JavaScript in `calculateValue` |
| Rows that repeat | no | yes | yes | yes |

The whole form in Formdown:

```formdown
# Purchase request

@requester: [text required]
@department: [select required options="Sales,Production,Research"]
@item: [text required]
@quantity: [number required min=1]
@unit_price: [number required min=0]
@amount: [number compute="quantity * unit_price"]
@budget: [radio required options="Planned,Not planned"]
@reason: [textarea visible-if="budget=Not planned" required-if="budget=Not planned"]
@needed_by: [date]
```

Formdown is short partly because it says less: labels come from the field names here, and the JSON of SurveyJS and Form.io
is normally made with a visual form builder rather than by hand. The longer definitions also hold what Formdown has no words for.

## Checking a submission on the server

| Submission | Formdown | JSON Forms (`ajv`) | SurveyJS | Form.io |
|---|---|---|---|---|
| Complete | accepts | accepts | accepts | accepts |
| Not planned, no reason | refuses | refuses | refuses | refuses |
| Not planned, with a reason | accepts | accepts | accepts | accepts |
| Quantity 0 | refuses | refuses | refuses | refuses |
| A date that does not exist (`2026-02-30`) | refuses | refuses | **accepts** | **accepts** |
| A department that was not offered | refuses with `offeredOnly` | refuses | refuses | refuses |
| An amount that is not quantity × price | works it out again with `computedData` | **accepts it as sent** | works it out again | works it out again |

Three things to know when a server relies on Formdown:

- **`validateForm` alone accepts a choice that was not offered.** A saved value whose option was renamed since stays valid;
  `{ offeredOnly: true }` refuses it.
- **`validateForm` alone takes an amount as it was sent.** A page can send any number. `computedData(data, schema)` works the
  computed fields out again.
- **It is JavaScript.** A JSON Schema can be checked in most languages.

[SYNTAX.md](SYNTAX.md#validation-system) shows the three lines a server needs.

Form.io refuses an unknown department only with `onlyAvailableItems` on the field, and works the amount out on the server only with
`calculateServer`; both are set in the definition here.

## Not compared

How the forms look, how fast they are, their accessibility (Formdown's own is in [CONFORMANCE.md](CONFORMANCE.md)), form
builders, storage, file uploads, and price.
