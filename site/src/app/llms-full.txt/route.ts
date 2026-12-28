import { getDocsPages } from '@/lib/pages'
import { SITE_URL } from '@/lib/seo'

export const dynamic = 'force-static'

/** The documentation as it is written, one page after another, links made absolute. */
export function GET() {
    const pages = getDocsPages().map(({ url, markdown }) =>
        `<!-- ${url} -->\n\n${markdown.trim().replace(/\]\(\/(?!\/)/g, `](${SITE_URL}/`)}\n`)
    return new Response(pages.join('\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
