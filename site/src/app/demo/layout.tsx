import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata(
    'Interactive Demo',
    'Try Formdown live! Create and test interactive forms using markdown syntax with real-time preview. Explore sample forms and see the power of formdown in action.',
    '/demo/',
)

export default function DemoLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return children
}
