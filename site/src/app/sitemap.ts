import { MetadataRoute } from 'next'
import { getSitePages } from '@/lib/pages'

export const dynamic = 'force-static'
export const revalidate = false

export default function sitemap(): MetadataRoute.Sitemap {
    const { home, demo, docs } = getSitePages()
    return [home, demo, ...docs].map(({ url, changed }) => ({ url, ...(changed && { lastModified: changed }) }))
}
