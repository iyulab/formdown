import type { Metadata } from 'next'

export const SITE_URL = 'https://formdown.dev'

const image = { url: '/logo.png', width: 1200, height: 630, alt: 'Formdown - Markdown-based Form Builder' }

/**
 * A page's own title, description and address. A page that sets `openGraph` replaces the root layout's
 * whole, picture included, and one that sets no canonical address inherits the home page's: every page
 * goes through here so that neither is left out.
 */
export function pageMetadata(title: string, description: string, path: string): Metadata {
    const shared = `${title} | Formdown`
    return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: { type: 'website', locale: 'en_US', siteName: 'Formdown', url: path, title: shared, description, images: [image] },
        twitter: { card: 'summary_large_image', title: shared, description, images: [image.url] },
    }
}
