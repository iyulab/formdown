# FormDown Syntax Reference

FormDown extends Markdown with form field syntax while maintaining **100% compatibility** with existing Markdown.

## Core Principle

FormDown fields use the pattern `@field_name: [type attributes]` for clarity and Markdown compatibility.

## Form Declaration and Hidden Form Architecture

FormDown uses a **hidden form architecture** that separates form definition from field definition for clean styling and flexible layout:

### Form Declaration Syntax
```formdown
// Basic form declaration
@form[action="/submit" method="POST"]

// Form with custom ID
@form[id="contact-form" action="/contact" method="POST"]

// Multiple forms in one document
@form[id="login" action="/login" method="POST"]
@form[id="register" action="/register" method="POST"]
```

### Hidden Form Implementation
FormDown generates hidden form elements that don't interfere with your document styling:

```html
<!-- Generated hidden form -->
<form hidden id="formdown-form-1" action="/submit" method="POST"></form>

<!-- Fields reference the form via form attribute -->
<input type="text" name="username" form="formdown-form-1">
<input type="email" name="email" form="formdown-form-1">
```

### Field-Form Association
```formdown
@form[action="/submit" method="POST"]

// Fields automatically associate with the most recent @form
@username: [text required]
@email: [email required]

// Or explicitly specify form association
@special_field: [text form="other-form-id"]
```

**Benefits of Hidden Form Architecture:**
- ✅ **Clean styling**: No form wrapper interfering with CSS layout
- ✅ **Flexible positioning**: Fields can be placed anywhere in the document
- ✅ **Multiple forms**: Support multiple forms in one document
- ✅ **HTML standards**: Uses native HTML `form` attribute for proper association

## Field Grouping (Sections)

FormDown supports logical grouping of form fields using the `## [Group Label]` syntax. This generates semantic HTML `<fieldset>` and `<legend>` elements following WCAG accessibility best practices.

### Basic Group Syntax
```formdown
## [Personal Information]
@first_name*: [text]
@last_name*: [text]
@email*: [email]

## [Contact Details]
@phone: [tel]
@address: [textarea rows=2]

## [Preferences]
@newsletter: [checkbox content="Subscribe to newsletter"]
@theme: [radio options="Light,Dark,Auto"]
```

### Generated HTML Structure
```html
<fieldset class="formdown-group" data-group="formdown-group-personal-information">
  <legend>Personal Information</legend>
  <!-- Fields within this group -->
</fieldset>

<fieldset class="formdown-group" data-group="formdown-group-contact-details">
  <legend>Contact Details</legend>
  <!-- Fields within this group -->
</fieldset>
```

### Collapsible Groups
Groups can be made collapsible or start in a collapsed state:

```formdown
## [Basic Settings]
@name*: [text]
@email*: [email]

## [Advanced Settings collapsible]
@api_key: [text]
@timeout: [number min=1 max=60]

## [Developer Options collapsed]
@debug_mode: [checkbox]
@log_level: [select options="Error,Warning,Info,Debug"]
```

**Modifiers:**
- `collapsible` - Group can be collapsed/expanded by the user
- `collapsed` - Group starts in a collapsed state (implies collapsible)

**Generated HTML with collapsible:**
```html
<fieldset class="formdown-group" data-group="formdown-group-advanced-settings" data-collapsible="true">
  <legend>Advanced Settings</legend>
  <!-- Fields -->
</fieldset>

<fieldset class="formdown-group" data-group="formdown-group-developer-options" data-collapsible="true" data-collapsed="true">
  <legend>Developer Options</legend>
  <!-- Fields -->
</fieldset>
```

### Group vs Regular Headings
FormDown distinguishes between group declarations and regular Markdown headings:

```formdown
## Regular Heading
This is a regular Markdown heading that renders as <h2>.

## [Grouped Section]
@field1: [text]
@field2: [text]
This creates a fieldset group for the fields below.

## Another Regular Heading
@ungrouped_field: [text]
This field is NOT in any group (group closed by regular heading).
```

**Key differences:**
- `## [Label]` → Creates a `<fieldset>` group for form fields
- `## Label` → Standard Markdown `<h2>` heading (closes any open group)

### Accessibility Benefits
Using `<fieldset>` and `<legend>` elements provides:
- ✅ **Screen reader support**: Groups are announced with their labels
- ✅ **Semantic structure**: Clear relationship between fields and their group
- ✅ **Keyboard navigation**: Improves form navigation for assistive technologies
- ✅ **Visual organization**: Default browser styling groups related fields

### Schema Integration
Group information is included in the parsed schema:

```typescript
const parsed = parseFormdown(content)

// Access group declarations
parsed.groupDeclarations // Array of GroupDeclaration objects
// [{ id: 'formdown-group-personal-info', label: 'Personal Info', collapsible: false }]

// Fields have group reference
parsed.forms[0].group // 'formdown-group-personal-info'
```

## Conditional Fields

FormDown supports conditional field visibility and behavior based on other field values. This enables dynamic forms that show, hide, enable, or disable fields based on user input.

### Conditional Attributes

| Attribute | Description | Example |
|-----------|-------------|---------|
| `visible-if` | Show field when condition is true | `visible-if="has_coupon"` |
| `hidden-if` | Hide field when condition is true | `hidden-if="is_guest"` |
| `enabled-if` | Enable field when condition is true | `enabled-if="agree_terms"` |
| `disabled-if` | Disable field when condition is true | `disabled-if="is_locked"` |
| `required-if` | Make field required when condition is true | `required-if="has_coupon"` |

### Condition Syntax

**Equality check:**
```formdown
@order_type{Individual,Corporate}: r[]
@company_name: [text visible-if="order_type=Corporate"]
```

**Inequality check:**
```formdown
@status{Active,Inactive}: r[]
@notes: [textarea visible-if="status!=Active"]
```

**Several values,** separated by commas as options are: `=` holds for any of them, `!=` for none of them. A comma that belongs to a value is written `\,`.
```formdown
@status{Received,Repairing,Repaired,Returned}: s[]
@repair_notes: [textarea visible-if="status=Repairing,Repaired"]
```

**Truthy check (checkbox/boolean):**
```formdown
@has_coupon: c[]
@coupon_code: [text visible-if="has_coupon" required-if="has_coupon"]
```

**Falsy check (negation):**
```formdown
@newsletter: c[]
@unsubscribe_reason: [textarea visible-if="!newsletter"]
```

### Real-World Examples

**Order Form with Conditional Business Fields:**
```formdown
# Order Form

@customer_type{Individual,Business}: r[]
@name*: []
@company: [visible-if="customer_type=Business"]
@tax_id: [visible-if="customer_type=Business" required-if="customer_type=Business"]
```

**Payment Form with Conditional Card Fields:**
```formdown
@payment_method{Cash,Credit Card,Bank Transfer}: r[]

@card_number: [text visible-if="payment_method=Credit Card"]
@card_expiry: [text visible-if="payment_method=Credit Card"]
@card_cvv: [text visible-if="payment_method=Credit Card"]

@bank_name: [text visible-if="payment_method=Bank Transfer"]
@account_number: [text visible-if="payment_method=Bank Transfer"]
```

**Terms Agreement with Conditional Submit:**
```formdown
@agree_terms: c[content="I agree to the terms and conditions"]
@submit: [submit enabled-if="agree_terms"]
```

### At runtime

`<formdown-ui>` applies the conditions as values change: a field whose `visible-if` does not hold (or whose `hidden-if` does) is hidden with its label; `enabled-if`/`disabled-if` enable and disable it; `required-if` makes it required while it can be filled in. **A hidden or disabled field keeps its value** — hiding is not clearing; whoever holds the data decides. Other conditions read a hidden field as blank, though: with `@detail: [text visible-if="kind"]`, `detail` is hidden along with `kind`, whatever `kind` keeps. A disabled field is read as it is. `validateForm` follows the same rules: it asks for a field `required-if` makes required, and does not ask for one its conditions hide or disable. To store a filled form, read how each field stood beside its data: `getConditionStates()` on `<formdown-ui>` (or `conditionStates(schema, data)` from `@formdown/core`, for any other host) gives `{ visible, enabled, required }` for every field by name, so a field hidden by a condition can be told from one left blank, and a value kept in a field that is hidden now from an answer.

A condition names a field the way a field is named, in any script: `visible-if="구분=법인"`.

### Generated HTML

Conditional fields also carry data attributes, for hosts that render the HTML themselves:

```html
<div class="formdown-field formdown-conditional"
     data-visible-if-field="order_type"
     data-visible-if-operator="="
     data-visible-if-value="Corporate">
    <label for="company_name">Company Name</label>
    <input type="text" id="company_name" name="company_name">
</div>
```

### Schema Integration

Conditional information is included in the parsed schema:

```typescript
const schema = getSchema(content)
schema.company_name.conditions // {
//   visibleIf: { field: 'order_type', operator: '=', value: 'Corporate' }
// }
```

## Relations

A block field can say that its value names a record of another kind — a customer, an item — by writing an arrow and the target's name before the colon:

```formdown
@customer -> Customer: [select]
@tags <-> Tag: [checkbox]
```

- `-> Target` — the value names one record of `Target` (a foreign key).
- `<-> Target` — the value names several (many to many).

The target is the host's own identifier for the kind of record, so it is spelled more freely than a field name: letters, digits and `_` in any script, with `-` and `.` inside — `-> food-business`, `-> crm.contact`, `-> 2024-orders`.

The parser attaches the relation to the field and leaves the rest of the field as written:

```typescript
const { forms } = parseFormdown(content)
forms[0].relation // { target: 'Customer', type: 'fk' }
forms[1].relation // { target: 'Tag', type: 'many-to-many' }
```

What the target names, and which values it offers, is the host's to decide: Formdown does not check that `Target` exists, and the field renders as its own type. A host fills it with the target's records through `choices` (see the UI package), keeping each record's id as the value and its name as the label. A field without an arrow has no `relation`.

## Suggestion Attributes

A form can say how a host that suggests values should treat a field — which fields the records can answer, which only describe what was found, and which must not be suggested at all. These are `suggest:*` attributes:

```formdown
@customer: [text suggest:evidence=false]
@handler: [select options="kim,lee,park" suggest:role=judged suggest:policy=confirm suggest:must-catch="park"]
@fault_code: [text suggest:role=judged suggest:coarse=2]
@note: [textarea suggest:role=observed]
@industry: [select options="farming,retail" suggest:role=judged suggest:together=coding]
@occupation: [select options="clerk,driver" suggest:role=judged suggest:together=coding]
```

| Attribute | Values | Meaning |
|---|---|---|
| `suggest:role` | `judged`, `observed` | `judged`: a value the records can suggest — who handles it, which class it falls in. `observed`: written down as it is found — a clue for the others |
| `suggest:policy` | `offer`, `confirm`, `off` | `offer`: suggest. `confirm`: suggest, but only the person puts the value in. `off`: never suggest |
| `suggest:evidence` | `true`, `false` | `false` keeps the field out of the clues for other fields — an identity such as a name |
| `suggest:parent` | a field name | The field whose value this field's choices depend on |
| `suggest:coarse` | a whole number | How many leading characters of a value name its broader class — the chapter of a fault code |
| `suggest:must-catch` | values, comma-separated | Values that must not be missed: where one of them is the answer, a host asks rather than stays quiet. On a field with options, each must be one of them |
| `suggest:together` | a group name | Fields settled together — an industry and an occupation, a class and its detail. Where one open field of the group has no suggestion, a host shows none for the others either, so a person deciding the unsure one is not led by the sure one. Two or more fields share the name |

Formdown reads and checks them, and moves them out of the field's attributes into `suggest`, so they never reach the page (a `role=` there would be read as the control's ARIA role). What they lead to is the host's to do: Formdown does not suggest anything itself.

```typescript
const { forms } = parseFormdown(content)
forms[1].suggest // { role: 'judged', policy: 'confirm', mustCatch: ['park'] }
getSchema(content).handler.suggest // the same
```

`formatField` and `formatFormdown` write them back. A name Formdown does not know, or a value it cannot read, is reported and left out (see Diagnostics).


FormDown supports declarative layout options at both form and field levels for flexible form presentation.

### Form-Level Layout

Declare layout options in the `@form` declaration:

```formdown
@form[id="contact" layout="horizontal" label-width="150px"]

@name*: []
@email*: @[]
@phone: %[]
```

**Layout Attributes:**

| Attribute | Description | Example |
|-----------|-------------|---------|
| `layout` | Form layout style | `layout="horizontal"` |
| `label-width` | Width of labels | `label-width="120px"` |
| `columns` | Grid columns | `columns="2"` |
| `gap` | Grid gap | `gap="1rem"` |

**Layout Styles:**
- `vertical` (default) - Labels above fields
- `horizontal` - Labels inline with fields
- `inline` - All fields in one line

**Custom CSS Properties:**
```formdown
@form[id="custom" --custom-color="blue" --custom-spacing="10px"]
```

### Field-Level Layout

Individual fields can have layout attributes:

```formdown
@form[id="registration" layout="grid" columns="2" gap="16px"]

@first_name*: []
@last_name*: []
@email*: @[span="2"]           // Span 2 columns
@address: [span="2"]
@city: []
@zip: [width="120px"]          // Fixed width
```

**Field Layout Attributes:**

| Attribute | Description | Example |
|-----------|-------------|---------|
| `width` | Field width | `width="200px"` |
| `span` | Grid column span | `span="2"` |
| Custom CSS | Any `--*` property | `--field-bg="gray"` |

### Generated HTML

Layout options generate CSS custom properties and data attributes:

```html
<form hidden id="contact"
      data-layout="horizontal"
      style="--formdown-label-width: 150px; --formdown-columns: 2;">
</form>

<div class="formdown-field" style="grid-column: span 2">
    <label for="email">Email</label>
    <input type="email" id="email" name="email">
</div>
```

## Datalist (Autocomplete Suggestions)

FormDown supports HTML5 datalists for providing autocomplete suggestions on text inputs.

### Shorthand Datalist Declaration

Define reusable datalists with the `@#id: options` syntax:

```formdown
@#countries: USA,Canada,UK,Germany,France,Japan
@#cities: Seoul,Tokyo,New York,London,Paris

@country: [text datalist="#countries"]
@city: [text datalist="#cities"]
```

### Explicit Datalist Declaration

For more control, use the full `@datalist` syntax:

```formdown
@datalist[id="priorities" options="Low,Medium,High,Critical"]

@task_priority: [text datalist="#priorities"]
```

### Inline Datalist Options

For one-off datalists, specify options directly:

```formdown
@status: [text datalist="Open,In Progress,Resolved,Closed"]
```

### Auto-Generated Datalist (Shorthand Syntax)

Use curly braces to auto-create a datalist:

```formdown
@country{USA,Canada,UK}: [text]    // Creates datalist automatically
@priority{Low,Medium,High}: [text]
```

### Multiple Fields Sharing Datalist

```formdown
@#cities: Seoul,Tokyo,Beijing,Shanghai

@origin: [text datalist="#cities"]
@destination: [text datalist="#cities"]
```

### Generated HTML

```html
<datalist id="countries">
    <option value="USA">USA</option>
    <option value="Canada">Canada</option>
    <option value="UK">UK</option>
</datalist>

<input type="text" id="country" name="country" list="countries">
```

### Combining with Conditional Fields

```formdown
@#categories: Electronics,Books,Clothing,Other

@has_product: c[]
@category: [text datalist="#categories" visible-if="has_product"]
```

## Smart Label Generation

FormDown automatically generates human-readable labels from field names when no custom label is provided. This feature helps create clean, readable forms without requiring explicit labels for every field.

### Field Naming Rules

- Field names start with a letter or an underscore. Letters in any script count: `name`, `증상`, `名前`, `naïve`
- Field names cannot start with a number
- Field names can contain letters, numbers, and underscores
- Field names must be unique within a document
- A field that breaks these rules is not created, and the problem is reported in `diagnostics` (see [Diagnostics](#diagnostics))
- Automatic labels follow one rule for every name: underscores and camelCase boundaries become spaces, and each word starts with a capital letter (`first_name` → "First Name", `naïve` → "Naïve"). Scripts without letter case keep their characters (`증상` → "증상", `재현_절차` → "재현 절차")

### Automatic Label Formatting

FormDown intelligently converts field names to proper labels:

```formdown
// Snake case → Title Case
@first_name: []           → "First Name"
@email_address: []        → "Email Address"
@phone_number: []         → "Phone Number"

// Camel case → Title Case
@firstName: []            → "First Name"
@emailAddress: []         → "Email Address"
@userPhoneNumber: []      → "User Phone Number"

// Single words → Capitalized
@name: []                 → "Name"
@email: []                → "Email"
@age: []                  → "Age"
```

**Three ways to define field labels:**

```formdown
// Method 1: Using parentheses (recommended for readability)
@field_name(Custom Label): [type attributes]

// Method 2: Using label attribute 
@field_name: [type label="Custom Label" attributes]

// Method 3: Let FormDown generate smart labels automatically
@field_name: [type attributes]

// Examples
@user_name(Full Name): [text required]           // Custom label via parentheses
@user_name: [text required label="Full Name"]    // Custom label via attribute
@user_name: [text required]                      // Smart label: "User Name"
```

## Label Definition Methods

### Method 1: Parentheses Syntax (Recommended)
```formdown
@user_name(Full Name): [text required]
@email_address(Email Address): [email required]
@phone_number(Phone): [tel]
```

A label may hold one level of parentheses of its own, as labels on paper forms often do; the label ends at its own closing parenthesis:
```formdown
@address(Address (street, city)): [text]
@birth_date(Date of birth (MM/DD/YYYY)): [date]
```

**Benefits:**
- **Cleaner syntax** - Separates label from attributes
- **Better readability** - Label stands out visually
- **Less verbose** - No need for `label=` attribute

### Method 2: Label Attribute
```formdown
@user_name: [text required label="Full Name"]
@email_address: [email required label="Email Address"]
@phone_number: [tel label="Phone"]
```

**Benefits:**
- **Attribute consistency** - Treats label like any other attribute
- **Familiar pattern** - Similar to HTML attributes
- **Conditional labels** - Can use dynamic values in frameworks

### When to Use Which?

**Use parentheses `@field(Label):` when:**
- Writing static forms with fixed labels
- Prioritizing readability and clean syntax
- Labels are simple text without special characters

**Use `label=` attribute when:**
- Labels contain quotes or special characters
- Building dynamic forms with template engines
- Consistency with other attribute patterns is important

**Mixed usage is perfectly fine:**
```formdown
@name(Full Name): [text required]
@description: [textarea label="Tell us about yourself" rows=4]
@submit_btn: [submit label="Send Application"]
```

## Minimal Syntax

FormDown supports minimal syntax for common use cases:

### Block Fields - Empty Brackets
```formdown
// Minimal syntax (defaults to text input)
@name: []
@email: []
@phone: []

// Equivalent to
@name: [text]
@email: [text] 
@phone: [text]
```

### Inline Fields - Optional Brackets
```formdown
// Minimal inline syntax
Hello ___@name!
Your age is ___@age.

// Equivalent to
Hello ___@name[text]!
Your age is ___@age[text].
```

**When to use minimal syntax:**
- ✅ **Simple text inputs** without validation
- ✅ **Rapid prototyping** and quick forms
- ✅ **Default behavior** is sufficient

**When to use full syntax:**
- 🔧 **Specific input types** (email, number, date, etc.)
- 🛡️ **Validation rules** (required, min/max, pattern)
- 🎨 **Custom attributes** (classes, data attributes)

## Field Types

### Text Inputs
```formdown
@name: [text required]
@email: [email required]
@password: [password minlength=8]
@phone: [tel]
@website: [url]
@age: [number min=18 max=100]
@birth_date: [date]
@appointment_time: [time]
@birth_month: [month]
@work_week: [week]
@theme_color: [color]
@avatar: [file accept="image/*"]
@volume: [range min=0 max=100]

// Minimal syntax - defaults to text input
@name: []
@description: []
```

### Text Areas
```formdown
@description: [textarea rows=4]
@comments: [textarea required placeholder="Your thoughts..."]
```

### Selection Fields
```formdown
// Radio buttons - single selection (inline by default)
@gender: [radio options="Male,Female,Other"]

// Single checkbox - for yes/no or agreement
@newsletter(Subscribe to newsletter): [checkbox]
@terms(I agree to terms and conditions): [checkbox required]

// Checkbox group - multiple selection (inline by default)
@interests: [checkbox options="Web,Mobile,AI,Design"]

// Vertical layout for longer option lists
@preferences: [checkbox layout="vertical" options="Email Notifications,SMS Alerts,Phone Calls,Push Notifications"]

// Select dropdown
@country: [select options="USA,Canada,UK,Other"]
```

**Checkbox Types:**
- **Single checkbox**: `[checkbox]` - Creates a single checkbox for yes/no, agreement, or subscription
- **Checkbox group**: `[checkbox options="..."]` - Creates multiple checkboxes for multi-select
- **Switch**: `[checkbox switch]` or `c[switch]` - A single checkbox shown as an on/off switch, for a setting that takes effect rather than a statement to agree to. It is still one checkbox: its value is a boolean, it can be `required` and `checked`, and the schema marks it `switch: true`. It renders as the HTML switch (`<input type="checkbox" switch>`) with `role="switch"`, so it is announced as a switch where a browser does not draw one; `formdown-ui` draws the track and knob the same in every browser (`--formdown-switch-on-color`, `--formdown-switch-off-color`, `--formdown-switch-knob-color`). `switch` on a checkbox with options, or on another type, is ignored and reported (`switch-needs-single-checkbox`)

```formdown
@dark_mode(Dark mode): c[switch]
@notify(Email me about replies): [checkbox switch checked]
```

**Checkbox Content Attribute:**
For single checkboxes, you can use the `content` attribute to specify the display text with priority: **content > label > name**

```formdown
// Using content attribute for precise checkbox text
@terms: [checkbox required content="I agree to the terms and conditions"]
@privacy: [checkbox content="I have read and accept the privacy policy"]

// Content takes priority over label
@newsletter(Newsletter): [checkbox content="Subscribe to our weekly newsletter"]
// Result: Displays "Subscribe to our weekly newsletter" (not "Newsletter")

// Without content, uses label or smart-generated label
@marketing: [checkbox]  // Displays: "Marketing"
```

**Layout Options:**
- **Default (inline)**: Options are displayed horizontally, wrapping to new lines as needed
- **`layout="vertical"`**: Options are displayed vertically, each on its own line

**Values and labels:**
An option can store a value apart from the text shown for it — write `value=Label`. The value is what the field holds (front matter, form data, conditions); the label is what people see, so it can be reworded without changing saved values. The split is at the first `=`: a label may contain `=`, a value may not. An option without `=` (or with nothing on one side of it) is a value shown as written.

```formdown
@kind: [select options="hw=Hardware,sw=Software,Other"]
@kind{hw=Hardware,sw=Software,Other}: s[]
```

A backslash keeps a character in its option: `\,` is a comma inside an option, `\=` an `=` inside a value, `\\` a backslash.

```formdown
@region: [select options="seoul=Seoul\, Gyeonggi,busan=Busan"]
```

**An "other" choice:**
End the options with `*` to add a choice whose value the person types; `*(text)` names it (default "Other"). The same can be written as the `allow-other` and `other-label="text"` attributes. The field's value is the text typed — not the choice's name.

```formdown
@browser: [radio options="Chrome,Firefox,*"]
@browser{Chrome,Firefox,*(Another browser)}: r[]
@browser: [radio options="Chrome,Firefox" allow-other other-label="Another browser"]
```

**Values the options do not offer:**
A selection field can be given a value that is not one of its options — from front matter or data written elsewhere, or saved before an option was renamed. It is shown as an extra choice after the offered ones, already chosen and marked `data-formdown-unlisted`, so the value is neither hidden nor reported as cleared. In a field with an "other" choice that choice holds it, with the value in its text box; a checkbox group shows any further ones as extra choices.

### Actions

FormDown supports two syntaxes for action elements (buttons):

#### New Action Syntax (Recommended) ⭐
```formdown
@[submit "Send Message"]                           // Submit button
@[reset "Clear Form"]                              // Reset button  
@[button "Calculate" onclick="calculate()"]        // Custom button
@[image "/submit.png" alt="Submit" src="/btn.png"] // Image button
```

#### Legacy Action Syntax (Still Supported)
```formdown
@submit_btn: [submit label="Submit Form"]
@reset_btn: [reset label="Clear Form"]
```

**Benefits of New Action Syntax:**
- **Semantic Clarity**: Clearly distinguishes actions (`@[action]`) from input fields (`@field: [type]`)
- **Markdown Compatibility**: Avoids confusion with Markdown link syntax `[text](url)`
- **Concise**: More intuitive and less verbose
- **Consistent**: Follows `@[action "label"]` pattern

An action element is named by `name="…"` when it has one (`@[submit "Approve" name="decision" value="approve"]`); otherwise by its kind and its place among the unnamed elements of that kind, `submit_1`, `submit_2`, so the same source always gives the same names.

**Action Types:**
- `submit` - Form submission button
- `reset` - Form reset button  
- `button` - Generic button for JavaScript actions
- `image` - Image-based submit button

**Advanced Examples:**
```formdown
// Button with CSS classes and data attributes
@[button "Advanced Search" class="btn-primary" data-toggle="modal"]

// Image button with dimensions
@[image "Submit Order" src="/images/submit.png" width="120" height="40"]

// Submit button with custom styling
@[submit "Complete Registration" class="btn-success btn-lg"]
```

## Inline Fields 

For embedding fields within text flow, use the `___@field[type attributes]` pattern:

```formdown
Welcome back, ___@user_name[text required]!

Your order details:
- Quantity: ___@quantity[number min=1 max=100] items
- Delivery date: ___@delivery_date[date required]
- Total amount: $___@amount[number min=0 step=0.01]

Special instructions: ___@notes[textarea rows=2 placeholder="Optional notes"]

Contact preference: ___@contact_method[radio options="Email,Phone,SMS"]

// Minimal inline syntax - brackets optional for simple cases
Welcome ___@user_name!
Please enter ___@age and ___@email.
```

**How an inline field behaves:**
- It is text in the sentence that one types into, not a separate control, so a typed inline field (`date`, `number`,
  `email`, …) offers no date picker or number keys: any text can be typed, and `validate()` reports a value that is not
  of the type, as it does for a block field
- Its value is part of the form's submission under its name, as a block field's is
- For a date picker or a number input, write the field as a block field (`@due: [date]`)

**Benefits of `___` prefix:**
- **Consistency**: Uses same `@field[type]` syntax as block fields
- **Visibility**: Easy to spot inline fields in text
- **No conflicts**: Unlikely to clash with existing Markdown syntax
- **Parsing simplicity**: Clear delimiter for parsers
- **Minimal syntax**: Brackets can be omitted for simple text fields

## Attributes

### Universal Attributes
- `label="text"` - Custom field label (overrides field name)
- `content="text"` - Display text for checkboxes (priority: content > label > name)
- `value="text"` - Default value for the field
- `required` - Field is mandatory
- `placeholder="text"` - Placeholder text
- `description="text"` - How to fill the field, shown under it and named by the field's `aria-describedby`
- `error-message="text"` - The field's own sentence when its value breaks a rule it declares — said instead of the
  rule's sentence, once, for whichever rule it breaks first (`@code: [text required pattern="[0-9]{3}" error-message="Three digits, please"]`).
  It is what `validate()` says; it is not drawn before the form is checked
- `compute="expression"` - A value worked out from other fields' numbers, not typed in: numbers and field names with
  `+ - * /` and parentheses (`*` and `/` first), as in `@amount: [number compute="quantity * price"]`. The field is
  read-only and follows the fields it reads as they change; while one of them holds no number, or it divides by zero,
  it is empty. A value it was given is kept until a field it reads changes. An expression that cannot be read, or that
  reads a field the form does not have, is reported (`invalid-compute`, `compute-unknown-field`).

A label, a description and an option are text: markup written in them shows as written, whether the body's own HTML is
trusted or not.
- `disabled` - Disable field

### Validation Attributes
- `minlength=n` / `maxlength=n` - Text length constraints
- `min=n` / `max=n` - Numeric/date constraints
- `pattern="regex"` - Custom validation pattern

### Selection Attributes
- `options="item1,item2,item3"` - Available choices

### Text Area Attributes
- `rows=n` - Number of visible rows

### HTML Extensibility

**All HTML attributes are supported** - FormDown passes through any attributes you specify:

```formdown
// Standard HTML attributes
@email: [email required autocomplete="email" spellcheck="false"]
@phone: [tel maxlength=15 inputmode="tel"]
@search: [text autocomplete="off" aria-label="Search products"]

// CSS classes and styling
@username: [text class="form-control" style="border: 2px solid blue"]
@password: [password data-strength="true" aria-describedby="pwd-help"]

// Custom data attributes for JavaScript
@slider: [range min=0 max=100 step=5 data-unit="%" data-live-update="true"]
@upload: [file accept="image/*" data-max-size="5MB" data-preview="true"]

// Accessibility attributes
@bio: [textarea rows=4 aria-required="true" aria-describedby="bio-hint"]
```

**Attribute Processing:**
- Boolean attributes: `required`, `disabled`, `readonly`
- String attributes: Quoted values `placeholder="Enter name"`
- Numeric attributes: Unquoted numbers `min=18`, `max=100`
- All attributes are passed directly to HTML elements

## Examples

### Contact Form (New Action Syntax) ⭐
```formdown
# Contact Us

@name(Full Name): [text required]
@email(Email Address): [email required]
@subject: [text required maxlength=100]
@message: [textarea required rows=5 placeholder="Your message..."]

@priority: [radio options="Low,Medium,High"]
@newsletter: [checkbox content="Subscribe to our weekly newsletter"]
@terms: [checkbox required content="I agree to the terms and conditions"]

@[submit "Send Message"]
@[reset "Clear Form"]
```

### Contact Form (Legacy Syntax)
```formdown
# Contact Us

@name(Full Name): [text required]
@email(Email Address): [email required]
@subject: [text required maxlength=100]
@message: [textarea required rows=5 placeholder="Your message..."]

@priority: [radio options="Low,Medium,High"]
@newsletter: [checkbox content="Subscribe to our weekly newsletter"]
@terms: [checkbox required content="I agree to the terms and conditions"]

@submit_form: [submit label="Send Message"]
```

### Contact Form (Shorthand Syntax)
```formdown
# Contact Us

@name*: []
@email*: @[]
@subject*: [maxlength=100]
@message*: T5[]

@priority{Low,Medium,High}: r[]
@newsletter(Subscribe to newsletter): c[]

@submit: [submit label="Send Message"]
```

### Registration Form  
```formdown
# User Registration

@username: [text required minlength=4 pattern="[a-zA-Z0-9_]+"]
@email: [email required]
@password: [password required minlength=8]
@age: [number min=13 max=120]

@terms(I agree to terms and conditions): [checkbox required]

@[submit "Create Account"]
@[reset "Clear Form"]
```

### Order Form with Inline Fields
```formdown
# Order Confirmation

Dear ___@customer_name[text required],

Please confirm your order:
- Product: ___@product[select options="Laptop,Phone,Tablet"]
- Quantity: ___@quantity[number min=1 max=10] units
- Delivery by: ___@delivery_date[date required]

Payment method: ___@payment[radio options="Credit Card,PayPal,Bank Transfer"]

Additional notes: ___@notes[textarea rows=3 placeholder="Special delivery instructions"]

@[submit "Confirm Order"]
@[button "Calculate Total" onclick="calculateTotal()"]
```

### Advanced Form with Custom Attributes
```formdown
# User Profile

@avatar(Profile Picture): [file accept="image/*" class="file-upload"]
@username: [text required minlength=3 autocomplete="username" spellcheck="false"]
@email(Email Address): [email required autocomplete="email" class="form-control"]
@birth_date(Date of Birth): [date max="2010-12-31"]
@bio: [textarea rows=4 maxlength=500 placeholder="Tell us about yourself..."]

@theme(Theme Preference): [radio options="Light,Dark,Auto" value="Auto"]
@notifications(Notification Settings): [checkbox options="Email,SMS,Push" class="notification-options"]

@privacy_level(Privacy Level): [range min=1 max=5 step=1 value=3 style="width: 200px"]

@[submit "Save Changes" class="btn btn-primary"]
@[button "Preview Profile" class="btn btn-secondary" onclick="previewProfile()"]
```

### Default Values with Value Attribute
```formdown
# Contact Form with Defaults

@form[action="/contact" method="POST"]

// Text fields with default values
@name: [text value="John Doe" placeholder="Enter your full name"]
@email: [email value="user@example.com" required]
@phone: [tel value="+1-555-0123"]

// Number fields with defaults
@age: [number value=25 min=18 max=100]
@quantity: [number value=1 min=1 max=10]

// Date/time fields with defaults
@meeting_date: [date value="2024-12-25"]
@appointment_time: [time value="14:30"]
@deadline: [datetime-local value="2024-12-25T14:30"]

// Text area with default content
@message: [textarea value="Please enter your message here..." rows=4]

// Selection fields with defaults
@country: [select value="USA" options="USA,Canada,UK,Australia"]
@priority: [radio value="Medium" options="Low,Medium,High"]
@features: [checkbox value="Email,SMS" options="Email,SMS,Push,Phone"]

// Range with default value
@satisfaction: [range value=8 min=1 max=10]

// Single checkbox (boolean)
@newsletter: [checkbox value=true content="Subscribe to newsletter"]

@submit: [submit label="Send Message"]
```

**Default Value Behavior:**
- **Text fields**: Pre-filled with the specified value
- **Number/Date fields**: Display the default value 
- **Select**: Pre-selects the matching option
- **Radio**: Pre-selects the matching option
- **Checkbox group**: Pre-checks matching options (comma-separated values in text; a list of values from data is taken as it is, so a value may contain a comma)
- **Single checkbox**: `value=true` checks the box, `value=false` unchecks it
- **Range**: Sets the initial position

## Attribute Values

Attributes go inside the brackets as `key="value"`, `key='value'`, `key=value` or a bare `key`.

- **Quoted values are strings, exactly as written**: `data-code="007"` is `"007"`, `aria-hidden="true"` is `"true"`, and both are rendered as written.
- **Unquoted values** that look like numbers or `true`/`false` are read as numbers and booleans: `min=0`, `rows=4`, `data-open=false`.
- **A bare key** is `true`: `required`, `disabled`.
- **Escapes** inside quotes: `\"` (or `\'` in single quotes) is a quote and `\\` is a backslash. Any other backslash is kept, so `pattern="\d{5}"` is the regular expression `\d{5}`.
- A quoted value may contain `]`: `placeholder="a ] b"`.
- A quoted value cannot span lines. Put multi-line values in [front matter](#front-matter).
- Attribute names are the names HTML allows (`data-x`, `x:note`, `data.v`): no whitespace, quotes, `=`, `/`, `<`, `>` or control characters. The name of a custom property (`--tone`) is letters, digits, `-` and `_`. An attribute with another name is left out of the form and reported. Values are HTML-escaped when rendered.

| Diagnostic | Meaning |
|---|---|
| `unterminated-attributes` | `[` is never closed with `]` on the same line |
| `unterminated-quoted-value` | A quoted value is never closed on the same line |

## Front Matter

A document may start with YAML front matter, the metadata block used by static site generators and note-taking tools. It opens with a `---` line on the first line of the document and closes with a `---` or `...` line.

```formdown
---
symptom: Freezes on save
severity: high
notes: |
  Happens only with files larger than 10 MB.
  Started after the last update.
---

Symptom: ___@symptom

@severity: [select options="low,medium,high"]

@notes: [textarea]
```

- The block is not rendered and is not part of `markdown`. It is returned as `frontMatter`: `data` (the parsed mapping), `raw` (the YAML text unchanged) and `span`.
- A key with the same name as a field becomes that field's `value`. It overrides a `value` written in the field itself, so one form can be filled from many documents.
- Keys that match no field are kept in `data` unchanged.
- YAML is the place for values with quotes, line breaks or leading zeros: `code: "007"` stays the string `"007"`.
- Only a block at the very start counts. A `---` line elsewhere is an ordinary Markdown rule, and so is a leading `---` without a closing line.

## Code

Field syntax inside code is text, not a field. This covers fenced code blocks (```` ``` ```` or `~~~`, closed by a fence of the same character at least as long as the opening one) and inline code spans (`` `___@example` ``). An unclosed fence runs to the end of the document. Use code to show Formdown syntax in a document without creating fields.

## Diagnostics

Parsing never fails and never drops a problem silently. `parseFormdown()` always returns a `diagnostics` array. It is empty for a clean document.

```typescript
const { forms, diagnostics } = parseFormdown('@1st: [text]\n\n___@a and ___@a')
// diagnostics:
// [{ code: 'invalid-field-name', severity: 'error', message: '...', span: { start: 0, end: 7, line: 1, column: 1 } },
//  { code: 'duplicate-field-name', severity: 'warning', message: '...', field: 'a', span: { start: 24, end: 29, line: 3, column: 11 } }]
```

| Code | Severity | Meaning |
|---|---|---|
| `invalid-field-name` | error | Field syntax whose name is not a valid name, e.g. `@1st: [text]`, or is `__proto__`, which no form data can hold. The field is not created |
| `unterminated-attributes` | error | A field opens `[` without a closing `]` on the same line |
| `unterminated-quoted-value` | error | A quoted attribute value is not closed on the same line |
| `unrecognized-field` | warning | A line shaped like a block field that is not read as one, so it shows as text: a shape the parser does not read (`@size: zz[]`), or a type and attributes written without their brackets (`@due: date`, `@kind: select options="a,b"`). The message says how to write it, and `fix` holds that text to put in place of `span` (`@due: [date]`, `@browser{Chrome,Firefox}: r[]`) |
| `text-after-field` | warning | Text follows the closing bracket of a block field. It belongs to no field and is not shown: write it as the field's label (`@terms(I agree): [checkbox]`), and write each field on its own line — `fix` puts a second field on the next one. A note that starts with `//` or `#` is not reported |
| `invalid-attribute-name` | warning | An attribute's name holds a character HTML does not allow in one, such as `/` or `>`. The attribute is left out of the form |
| `duplicate-field-name` | warning | A name is used by more than one field. All occurrences are kept; each one after the first is reported, with `field` and its `span` |
| `invalid-condition` | warning | A conditional attribute (`visible-if`, `hidden-if`, `enabled-if`, `disabled-if`, `required-if`) whose value is not a condition, e.g. `visible-if="a == 1"`. The field is kept without that condition |
| `condition-unknown-field` | warning | A condition names a field the form does not have, so it never holds (or, negated, always does) |
| `condition-cycle` | warning | Fields are shown or hidden by each other in a circle (or one by its own value), so there is no order to settle them in. They read each other's values as they are, hidden or not. Reported once per circle, with the next field in `related` |
| `front-matter-invalid-yaml` | error | The front matter is not valid YAML. `frontMatter.raw` keeps the text; `frontMatter.data` is empty |
| `front-matter-not-mapping` | error | The front matter is valid YAML but not a mapping of keys to values |
| `form-unknown` | warning | A field names a form (`form="…"`) that is not declared before it. The field belongs to the current form instead |
| `datalist-without-id` | warning | A `@datalist[…]` declaration has no `id`, so nothing can name it. It is ignored |
| `datalist-without-options` | warning | A datalist declaration (`@datalist[…]` or `@#id: …`) lists no options. It is ignored |
| `image-without-src` | warning | An image button (`@[image "…"]`) has no `src`, so it shows no image |
| `switch-needs-single-checkbox` | warning | `switch` is written on a checkbox with options or on another type, where there is no one value to turn on or off. It is ignored |
| `suggest-unknown` | warning | A `suggest:` attribute Formdown does not know, e.g. `suggest:rol`. It is ignored |
| `suggest-invalid` | warning | A `suggest:` attribute whose value cannot be read — a role other than `judged` or `observed`, a policy other than `offer`, `confirm` or `off`, `evidence` other than `true` or `false`, `coarse` not a whole number from 1, an empty `must-catch`, a `parent` naming the field itself, an empty `together`. It is ignored |
| `suggest-parent-unknown` | warning | `suggest:parent` names a field the form does not have. It is ignored |
| `suggest-must-catch-unlisted` | warning | `suggest:must-catch` names a value that is not one of the field's options. That value is ignored |
| `suggest-policy-on-observed` | warning | An observed field has `suggest:policy=offer` or `confirm`, which would suggest a field that is not suggested. The policy is ignored |
| `suggest-together-on-observed` | warning | An observed field has `suggest:together`, but an observed field is never suggested, so there is nothing to hold back. It is ignored |
| `suggest-together-alone` | warning | `suggest:together` names a group no other field of the form shares, so it holds nothing back. It is ignored |
| `front-matter-unread` | warning | The parser found front matter but was given no reader for it (`FormdownParser` without `frontMatter`), so `frontMatter.data` is empty and the values do not reach the fields |

`span` gives the location in the original source. `start` and `end` are 0-based character offsets. `line` and `column` are 1-based. `field` names the field a problem is about, when it is about one.

## Implementation Notes

### Field Names
- Use snake_case for API compatibility: `user_name`, `email_address`
- Field names become HTML `name` attributes
- Labels can be customized using `label="Custom Text"`

### HTML Output
```formdown
@form[action="/contact" method="POST"]
@email(Email Address): [email required autocomplete="email" class="form-control"]
```

Renders to:
```html
<!-- Hidden form element -->
<form hidden id="formdown-form-1" action="/contact" method="POST"></form>

<!-- Field with form association -->
<div class="formdown-field">
    <label for="email">Email Address *</label>
    <input type="email" id="email" name="email" required autocomplete="email" class="form-control" form="formdown-form-1">
</div>
```

**Custom attributes are preserved:**
```formdown
@slider(Volume Control): [range min=0 max=100 step=5 class="custom-slider"]
```

Renders to:
```html
<div class="formdown-field">
    <label for="slider">Volume Control</label>
    <input type="range" id="slider" name="slider" min="0" max="100" step="5" class="custom-slider">
</div>
```

### Data Collection
```json
{
  "email": "user@example.com",
  "user_name": "John Doe"
}
```

## Validation System

FormDown includes a built-in validation system that works with the core API functions.

### Field Validation

```typescript
import { validateField, validateForm, getSchema } from '@formdown/core'

// Validate a single field
const fieldErrors = validateField('', { 
  required: true, 
  name: 'email',
  label: 'Email Address'
})
// Returns: [{ field: 'email', message: 'Email Address is required' }]

// Validate entire form
const formData = { email: '', name: 'John' }
const schema = getSchema(formdownContent)
const result = validateForm(formData, schema)
// Returns: { isValid: false, errors: [...] }
```

`validateForm` checks `required`, the format of `number`, `range`, `email`, `url`, `tel` and `date`, `min`/`max` of numbers and dates, `minlength`/`maxlength`, `pattern`, and the validator of a registered field type. It does not check these — a browser does while the form is filled in, but a server that receives the data has to check them itself:

- a value that is not one of the options of a `select`, `radio` or `checkbox` field, unless asked to (`offeredOnly`, below)
- `step`
- `accept` and the size of a `file`
- the format and `min`/`max` of `time`, `datetime-local`, `month` and `week`

[CONFORMANCE.md](CONFORMANCE.md) sets the two side by side, field type by field type.

A server that receives a form checks it as data someone else wrote:

```typescript
import { computedData, getSchema, typedData, validateForm } from '@formdown/core'

const schema = getSchema(formdownContent)
const data = computedData(typedData(received, schema), schema)     // each `compute` field worked out here, not taken as sent
const result = validateForm(data, schema, { offeredOnly: true })   // a choice the form does not offer is refused
```

`offeredOnly` is off by default because a value saved before its option was renamed stays valid. A field with an "other"
choice takes any value either way. `computedData` leaves out a computed field that has no value — one it reads holds no number.

### FormdownUI Component Integration

```typescript
// FormdownUI automatically validates fields with validation attributes
// Access validation state through component methods
const formElement = document.querySelector('formdown-ui')
const validationResult = formElement.validate()

if (!validationResult.isValid) {
  console.log('Validation errors:', validationResult.errors)
}
```

## Programmatic API

### Component Creation

```typescript
import { createFormdownUI } from '@formdown/ui'
import { createFormdownEditor } from '@formdown/editor'

// Create FormdownUI component
const container = document.getElementById('form-container')
const formComponent = createFormdownUI(container, { content: formdownContent })

// Create FormdownEditor component
const editorContainer = document.getElementById('editor-container')
const editorComponent = createFormdownEditor(editorContainer, {
  content: formdownContent,
  mode: 'split',
  toolbar: true
})
```

### Data Management

```typescript
// Update form data programmatically
formComponent.updateData({ email: 'new@example.com', name: 'Jane' })

// Update single field
formComponent.updateField('email', 'updated@example.com')

// Get current form data
const currentData = formComponent.data
```