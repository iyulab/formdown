import { SITE_URL } from '@/lib/seo'

export const dynamic = 'force-static'

// Written out by hand because `Content-Signal` has no place in Next's robots type. Scripts and styles are open too:
// a search engine that cannot fetch them sees the pages unstyled and the demo empty.
export function GET() {
    return new Response(`User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
