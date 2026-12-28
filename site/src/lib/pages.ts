import { execFileSync } from 'child_process'
import path from 'path'
import { getDocPages } from './docs'
import { SITE_URL } from './seo'

export interface SitePage {
    url: string
    title: string
    description: string
    /** The day the page's source last changed, when the history is there to say it. */
    changed?: string
}

function git(...args: string[]): string {
    try {
        return execFileSync('git', args, { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
        return ''
    }
}

/** In a shallow clone every file seems to have changed in the one commit there is: no day is better than that. */
const hasHistory = git('rev-parse', '--is-shallow-repository') === 'false'

function changedOn(file: string): string | undefined {
    return (hasHistory && git('log', '-1', '--format=%cs', '--', path.join(process.cwd(), file))) || undefined
}

/** The documentation pages, the guide's first page at `/docs/`. */
export function getDocsPages(): (SitePage & { markdown: string })[] {
    return getDocPages().map(({ slug, title, description, markdown }) => ({
        url: `${SITE_URL}${docPath(slug)}`,
        title,
        description,
        markdown,
        changed: changedOn(`content/docs/${slug}.md`),
    }))
}

export function docPath(slug: string): string {
    return slug === 'index' ? '/docs/' : `/docs/${slug}/`
}

/** Every page there is to find: the sitemap and llms.txt are written from this. */
export function getSitePages(): { home: SitePage; demo: SitePage; docs: ReturnType<typeof getDocsPages> } {
    return {
        home: {
            url: `${SITE_URL}/`,
            title: 'Formdown',
            description: 'Forms written in Markdown: a readable text syntax that becomes an interactive HTML form, with web components to show and edit it.',
            changed: changedOn('src/app/page.tsx'),
        },
        demo: {
            url: `${SITE_URL}/demo/`,
            title: 'Interactive demo',
            description: 'Write Formdown in the browser and see the form it makes beside it.',
            changed: changedOn('src/app/demo/page.tsx'),
        },
        docs: getDocsPages(),
    }
}
