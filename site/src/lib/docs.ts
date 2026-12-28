import fs from 'fs';
import path from 'path';
import { marked } from 'marked';
import Prism from 'prismjs';

// Import language support
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-css';

export interface DocMeta {
    title: string;
    slug: string;
    content: string;
}

const DOCS_DIR = path.join(process.cwd(), 'content/docs');

// Configure marked with syntax highlighting
const renderer = new marked.Renderer();

renderer.code = function ({ text, lang }: { text: string; lang?: string }) {
    const validLang = lang && Prism.languages[lang] ? lang : 'markup';
    const highlighted = Prism.highlight(text, Prism.languages[validLang], validLang);
    return `<pre class="language-${validLang}"><code class="language-${validLang}">${highlighted}</code></pre>`;
};

// Headings get GitHub-style ids, so links such as /docs/api#formmanager-class land on them
const usedIds = new Map<string, number>();

function headingId(text: string): string {
    const base = text
        .toLowerCase()
        .replace(/<[^>]*>/g, '')
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .trim()
        .replace(/\s/g, '-');
    const seen = usedIds.get(base) ?? 0;
    usedIds.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
}

renderer.heading = function ({ tokens, depth, text }) {
    return `<h${depth} id="${headingId(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
};

marked.setOptions({
    renderer,
    gfm: true,
    breaks: false,
    pedantic: false
});

export function getDocSlugs(): string[] {
    if (!fs.existsSync(DOCS_DIR)) {
        return [];
    }

    return fs.readdirSync(DOCS_DIR)
        .filter(file => file.endsWith('.md'))
        .map(file => file.replace('.md', ''));
}

export function getDocBySlug(slug: string): DocMeta | null {
    const filePath = path.join(DOCS_DIR, `${slug}.md`);

    if (!fs.existsSync(filePath)) {
        return null;
    }

    const content = fs.readFileSync(filePath, 'utf8');

    // Extract title from first h1
    const titleMatch = content.match(/^# (.+)$/m);
    const title = titleMatch ? titleMatch[1] : slug.charAt(0).toUpperCase() + slug.slice(1);

    // Remove the first h1 to avoid duplication with the title displayed in the layout
    const contentWithoutFirstH1 = content.replace(/^# .+$/m, '').trim();

    usedIds.clear();
    const html = marked(contentWithoutFirstH1) as string;

    return {
        title,
        slug,
        content: html
    };
}

export function getAllDocs(): DocMeta[] {
    const slugs = getDocSlugs();
    return slugs.map(slug => getDocBySlug(slug)).filter(Boolean) as DocMeta[];
}

/** The order of the guide; a document that is not named here comes after these, by name. */
const ORDER = ['index', 'installation', 'quick-start', 'overview', 'basics', 'syntax', 'shorthand', 'reference', 'validation', 'styling',
    'api', 'field-helper', 'extensions', 'extension-examples', 'architecture', 'editor', 'examples'];

/** Each document's title, first paragraph as plain text, and source. */
export function getDocPages(): { slug: string; title: string; description: string; markdown: string }[] {
    const place = (slug: string) => (ORDER.includes(slug) ? ORDER.indexOf(slug) : ORDER.length);
    return getDocSlugs()
        .sort((a, b) => place(a) - place(b) || a.localeCompare(b))
        .map(slug => {
            const markdown = fs.readFileSync(path.join(DOCS_DIR, `${slug}.md`), 'utf8');
            return { slug, title: markdown.match(/^# (.+)$/m)?.[1] ?? slug, description: summaryOf(markdown), markdown };
        });
}

/** The first paragraph that is prose, without its Markdown, cut at a sentence when it is long. */
export function summaryOf(markdown: string): string {
    const paragraph = marked.lexer(markdown).find(token => token.type === 'paragraph');
    const text = (paragraph && 'text' in paragraph ? String(paragraph.text) : '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/:$/, '.');
    if (text.length <= 200) return text;
    const sentence = text.slice(0, 200).lastIndexOf('. ');
    return sentence > 40 ? text.slice(0, sentence + 1) : `${text.slice(0, text.lastIndexOf(' ', 197))}...`;
}
