import { LitElement, html, css, unsafeCSS } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import {
  FormManager,
  authoringCompletion,
  executeHooks,
  getExtensionStats,
  initializeExtensions,
  type Field
} from '@formdown/core'
// The preview is a `<formdown-ui>`: importing the package registers it.
import '@formdown/ui'
import styles from './styles.css?inline'
// Template functions inlined for better performance

/** A problem with the source the editor shows: Formdown's own diagnostics, then `field-validate` hook messages. */
interface SourceProblem {
    message: string
    severity: 'error' | 'warning'
    /** Line of the source (from 1), when the problem has a place */
    line?: number
}

/** Ask the `field-validate` hooks about the content; each may answer `{ valid: false, message }`. */
async function validateContent(content: string): Promise<{ isValid: boolean; errors: string[] }> {
    // No hook can be registered before the extension system is initialized, and asking would throw
    if (!getExtensionStats().initialized) return { isValid: true, errors: [] }
    try {
        const results = await executeHooks<{ valid?: boolean; message?: string } | undefined>('field-validate', { input: content }, content)
        const errors = results.filter(result => result && !result.valid && result.message).map(result => result!.message!)
        return { isValid: errors.length === 0, errors }
    } catch (error) {
        return { isValid: false, errors: [error instanceof Error ? error.message : 'Validation error'] }
    }
}

var defaultContent = `# Contact Form

Fill out the form below to get in touch:

@full_name: [text required placeholder="Enter your full name"]
@email_address: [email required]
@phone_number: [tel]
@message: [textarea rows=4 placeholder="Your message here..."]
@contact_method: [radio options="Email, Phone, Either"]
@newsletter_signup: [checkbox]`;

@customElement('formdown-editor')
export class FormdownEditor extends LitElement {
    static styles = css`${unsafeCSS(styles)}`

    // FormManager integration for Core-First architecture
    private formManager!: FormManager

    @property()
    content = defaultContent

    @property({ type: String })
    mode: 'edit' | 'split' | 'view' = 'split'

    @property({ type: String })
    placeholder = 'Try FormDown with smart labels! Field names like "full_name" become "Full Name" automatically...'

    @property({ type: Boolean })
    header = false

    @property({ type: Boolean })
    toolbar = true

    @state()
    private _data: Record<string, any> = {}

    // Data management via FormManager for consistency
    get data(): Record<string, any> {
        // FormManager에서 데이터 가져오기 시도, 없으면 내부 데이터 사용
        if (this.formManager) {
            const formData = this.formManager.getData()
            if (formData && Object.keys(formData).length > 0) {
                return formData
            }
        }
        return this._data
    }

    set data(value: Record<string, any>) {
        let cleanedValue: Record<string, any> = {}

        if (value !== null && value !== undefined && typeof value === 'object') {
            // Clean up nested formData structures
            if ('formData' in value && typeof value.formData === 'object') {
                cleanedValue = { ...value.formData }
            } else {
                cleanedValue = { ...value }
            }
        }

        // Sync FormManager with internal state
        this._data = cleanedValue
        if (this.formManager) {
            this.formManager.updateData(cleanedValue)
        }
        this.requestUpdate('data')
    }

    @state()
    private parseResult: { fields: Field[]; problems: SourceProblem[] } = { fields: [], problems: [] }

    /** Counts parses of the content; only the latest one's result is shown. */
    private parseRun = 0
    /** Settles once the extension system's plugins are registered; nothing is parsed or drawn before. */
    private extensionsReady?: Promise<void>

    // Parsing consults the field types plugins add: a parse before they are registered would read
    // their fields as something else.
    protected override async scheduleUpdate(): Promise<void> {
        await this.extensionsReady
        super.scheduleUpdate()
    }

    connectedCallback() {
        // Parsing and rendering run through the extension system; plugins registered on it apply here.
        // A failed plugin is reported by the extension system and leaves the core field types to parse.
        this.extensionsReady ??= initializeExtensions().catch(() => undefined)
        super.connectedCallback()

        // Initialize FormManager and EventOrchestrator bridge
        this.formManager = new FormManager()
        this.formManager.setupComponentBridge({
            id: 'formdown-editor',
            type: 'editor',
            emit: (event: string, data?: any) => {
                // Editor 이벤트를 DOM 이벤트로 변환
                this.dispatchEvent(new CustomEvent(event, {
                    detail: data, bubbles: true, composed: true
                }))
            },
            on: (_event: string, _handler: any) => {
                // Core 이벤트를 Editor에서 수신
                return () => {} // unsubscribe function
            }
        })

        // FormManager event subscription for data synchronization
        this.formManager.on('data-change', ({ formData }) => {
            // FormManager already handles field type processing
            this._data = formData
            this.requestUpdate('data')

            // Dispatch external event
            // The same shape `<formdown-ui>` reports: `detail.formData`.
            this.dispatchEvent(new CustomEvent('formdown-data-update', {
                detail: { formData }, bubbles: true, composed: true
            }))
        })
        
        // 기존 데이터가 있으면 FormManager와 동기화
        if (this._data && Object.keys(this._data).length > 0) {
            this.formManager.updateData(this._data)
        }

        // Use inner text as content if content property is default and inner text exists
        if (this.content === defaultContent && this.textContent?.trim()) {
            this.content = this.textContent.trim()
            // Clear the text content to avoid duplication
            this.textContent = ''
        }
    }

    willUpdate(changedProperties: Map<string | number | symbol, unknown>) {
        super.willUpdate(changedProperties)

        // The fields and problems follow the content however it changed: typed, inserted, or set from outside.
        if (changedProperties.has('content') && this.formManager) {
            void this.updateParseResult()
        }
    }

    render() {
        // Inline template rendering
        return html`
            <div class="editor-container mode-${this.mode}">
                ${this.mode !== 'view' ? html`
                    <div class="editor-panel">
                        ${this.header ? html`<div class="panel-header">Formdown Editor</div>` : ''}
                        ${this.renderToolbar()}
                        <textarea
                            class="editor-textarea"
                            .value=${this.content}
                            @input=${this.handleInput}
                            @keydown=${this.handleKeydown}
                            placeholder=${this.placeholder}
                            spellcheck="false"
                        ></textarea>
                        ${this.renderErrors()}
                        <div class="stats">
                            <span>Lines: ${this.content.split('\n').length}</span>
                            <span>Characters: ${this.content.length}</span>
                        </div>
                    </div>
                ` : ''}
                ${this.mode !== 'edit' ? html`
                    <div class="preview-panel">
                        ${this.header ? html`<div class="panel-header">Formdown UI</div>` : ''}
                        <div class="preview-content">
                            <div id="formdown-ui-container"></div>
                        </div>
                    </div>
                ` : ''}
            </div>
        `
    } updated(changedProperties: Map<string | number | symbol, unknown>) {
        super.updated(changedProperties)

        // If mode changed, preserve data and force update of formdown-ui
        if (changedProperties.has('mode')) {
            // Store current data to preserve it across mode changes
            const currentData = this._data

            // If switching to a mode that uses formdown-ui, ensure it gets updated
            if (this.mode !== 'edit') {
                this.updateFormdownUI()

                // Restore data after UI update
                if (currentData && Object.keys(currentData).length > 0) {
                    setTimeout(() => {
                        const container = this.shadowRoot?.querySelector('#formdown-ui-container')
                        const formdownUI = container?.querySelector('formdown-ui') as any
                        if (formdownUI) {
                            formdownUI.data = currentData
                        }
                    }, 0)
                }
            }
            return
        }

        // Update formdown-ui component when content or parseResult changes
        // Don't update on data changes to prevent infinite loops (data is updated directly)
        if (this.mode !== 'edit' && (
            changedProperties.has('content') ||
            changedProperties.has('parseResult')
        )) {
            this.updateFormdownUI()
        }

        // Handle data changes separately to avoid infinite loops
        if (changedProperties.has('data') && this.mode !== 'edit') {
            const container = this.shadowRoot?.querySelector('#formdown-ui-container')
            const formdownUI = container?.querySelector('formdown-ui') as any
            if (formdownUI) {
                // Always update formdown-ui data, even if it's empty or null (for clearing)
                formdownUI.data = this.data || {}
            }
        }
    } firstUpdated(changedProperties: Map<string | number | symbol, unknown>) {
        super.firstUpdated(changedProperties)

        // Initialize formdown-ui component on first render
        if (this.mode !== 'edit') {
            this.updateFormdownUI()
        }
    } private updateFormdownUI() {
        const container = this.shadowRoot?.querySelector('#formdown-ui-container')
        if (!container) return

        try {
            // Preview template via FormManager
            
            // Get or create formdown-ui element - 간소화된 버전
            let formdownUI = container.querySelector('formdown-ui') as any

            if (!formdownUI) {
                formdownUI = document.createElement('formdown-ui')
                formdownUI.style.width = '100%'
                formdownUI.style.height = '100%'

                // Event handling via Core EventOrchestrator
                formdownUI.addEventListener('formdown-data-update', (e: Event) => {
                    const customEvent = e as CustomEvent
                    let newData = customEvent.detail?.formData || customEvent.detail
                    // FormManager를 통해 데이터 업데이트 (이벤트는 FormManager에서 자동 발송)
                    this.formManager.updateData(newData)
                })

                formdownUI.addEventListener('formdown-change', (e: Event) => {
                    // change 이벤트는 그대로 전달
                    this.dispatchEvent(new CustomEvent('formdown-change', {
                        detail: (e as CustomEvent).detail, bubbles: true, composed: true
                    }))
                })

                container.appendChild(formdownUI)
            }

            // Core 템플릿을 사용한 간단한 업데이트
            formdownUI.setAttribute('content', this.content)
            if (this._data && Object.keys(this._data).length > 0) {
                formdownUI.data = this._data
            }
        } catch (error) {
            const message = document.createElement('div')
            message.style.cssText = 'padding: 1rem; color: #dc2626'
            message.textContent = `Preview Error: ${error instanceof Error ? error.message : 'Unknown error'}`
            container.replaceChildren(message)
        }
    }

    /** A completion is being inserted: its own input is not completed again. */
    private completing = false

    /**
     * Takes what was typed, completing a field just started (`___` → `___@`, `@name: ` → `@name: []`,
     * see `authoringCompletion`). The completion goes in as typing does, so one undo takes it away.
     */
    private handleInput(e: Event) {
        const target = e.target as HTMLTextAreaElement
        const caret = target.selectionStart
        if ((e as InputEvent).inputType === 'insertText' && !this.completing && caret === target.selectionEnd) {
            const completion = authoringCompletion(target.value, caret)
            if (completion) {
                this.completing = true
                // Where the browser cannot insert as typing, the text still goes in, without its own undo step.
                if (!document.execCommand?.('insertText', false, completion.text)) {
                    target.setRangeText(completion.text, caret, caret, 'end')
                }
                this.completing = false
                target.setSelectionRange(caret + completion.caret, caret + completion.caret)
            }
        }
        this.content = target.value
        this.dispatchContentChange()
    }

    private handleKeydown(e: KeyboardEvent) {
        // Handle tab indentation
        if (e.key === 'Tab') {
            e.preventDefault()
            const target = e.target as HTMLTextAreaElement
            const start = target.selectionStart
            const end = target.selectionEnd

            const before = target.value.substring(0, start)
            const after = target.value.substring(end)

            target.value = before + '  ' + after
            target.selectionStart = target.selectionEnd = start + 2

            this.content = target.value
            this.dispatchContentChange()
        }
    }

    private insertSnippet(snippet: string) {
        const textarea = this.shadowRoot?.querySelector('.editor-textarea') as HTMLTextAreaElement
        if (!textarea) return

        const start = textarea.selectionStart
        const end = textarea.selectionEnd
        const before = this.content.substring(0, start)
        const after = this.content.substring(end)

        this.content = before + snippet + after
        this.dispatchContentChange()

        // Focus and position cursor after the inserted snippet
        this.updateComplete.then(() => {
            textarea.focus()
            textarea.selectionStart = textarea.selectionEnd = start + snippet.length
        })
    }

    private async updateParseResult() {
        const run = ++this.parseRun
        const content = this.content
        try {
            const parsed = this.formManager.parse(content)
            const fields = this.formManager.getFields() || []

            // `field-validate` hooks report problems with the content: { valid: false, message }
            const validation = await validateContent(content)
            // The content changed again while the hooks ran: the newer parse is the one to show.
            if (run !== this.parseRun) return

            this.parseResult = {
                fields,
                problems: [
                    ...(parsed?.diagnostics ?? []).map(diagnostic => ({
                        message: diagnostic.message,
                        severity: diagnostic.severity,
                        line: diagnostic.span?.line
                    })),
                    ...validation.errors.map(message => ({ message, severity: 'error' as const }))
                ]
            }
        } catch (error) {
            if (run !== this.parseRun) return
            this.parseResult = {
                fields: [],
                problems: [{ message: error instanceof Error ? error.message : 'Parse error', severity: 'error' }]
            }
        }
    }

    private dispatchContentChange() {
        // Unified event handling via Core EventOrchestrator
        this.dispatchEvent(new CustomEvent('contentChange', {
            detail: { content: this.content },
            bubbles: true,
            composed: true
        }))
    }

    // Simplified toolbar rendering
    private renderToolbar() {
        if (!this.toolbar) return ''
        
        const toolbarItems = [
            { name: 'Text', snippet: '@name: [text required]' },
            { name: 'Textarea', snippet: '@bio: [textarea rows=4]' },
            { name: 'Radio', snippet: '@gender: [radio required options="Option 1,Option 2"]' },
            { name: 'Check', snippet: '@interests: [checkbox options="Item 1,Item 2"]' },
            { name: 'Select', snippet: '@country: [select required options="USA,Canada,UK"]' },
            { name: 'Range', snippet: '@volume: [range min=0 max=100 unit="%"]' }
        ]

        return html`
            <div class="toolbar">
                ${toolbarItems.map(item => html`
                    <button class="toolbar-button" @click=${() => this.insertSnippet(item.snippet)}>
                        ${item.name}
                    </button>
                `)}
            </div>
        `
    }

    // The problems with the source, under it: they name its lines
    private renderErrors() {
        const { problems } = this.parseResult
        if (problems.length === 0) return ''

        return html`
            <div class="error-list">
                <strong>Problems:</strong>
                ${problems.map(problem => html`
                    <div class="error-item ${problem.severity}">${problem.line ? `Line ${problem.line}: ` : ''}${problem.message}</div>
                `)}
            </div>
        `
    }


    // Validation methods - delegate to FormdownUI component
    validate() {
        const previewContainer = this.shadowRoot?.querySelector('.preview-content')
        const formdownUI = previewContainer?.querySelector('formdown-ui') as any

        if (formdownUI && typeof formdownUI.validate === 'function') {
            return formdownUI.validate()
        }

        // Fallback validation result if FormdownUI is not available
        return {
            isValid: false,
            errors: [{ field: 'general', message: 'FormdownUI component not found for validation' }]
        }
    }

    // Get form data - delegate to FormdownUI component
    getFormData() {
        const previewContainer = this.shadowRoot?.querySelector('.preview-content')
        const formdownUI = previewContainer?.querySelector('formdown-ui') as any

        if (formdownUI && typeof formdownUI.getFormData === 'function') {
            return formdownUI.getFormData()
        }

        return {}
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'formdown-editor': FormdownEditor
    }
}
