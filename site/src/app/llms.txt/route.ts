import { getSitePages, type SitePage } from '@/lib/pages'
import { SITE_URL } from '@/lib/seo'

export const dynamic = 'force-static'

export function GET() {
    const { home, demo, docs } = getSitePages()
    const line = ({ title, url, description }: SitePage) => `- [${title}](${url}): ${description}`
    return new Response(`# Formdown

> ${home.description}

The whole documentation in one file: ${SITE_URL}/llms-full.txt

## Documentation

${docs.map(line).join('\n')}

## Try it

${line(demo)}

## Packages and source

- [@formdown/core](https://www.npmjs.com/package/@formdown/core): the parser, the schema and the HTML generator
- [@formdown/ui](https://www.npmjs.com/package/@formdown/ui): the web component that shows a form
- [@formdown/editor](https://www.npmjs.com/package/@formdown/editor): the web component that edits one, with a preview
- [Source code](https://github.com/iyulab/formdown): MIT
- [iyulab](https://iyulab.com/en/): the company that makes Formdown
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
