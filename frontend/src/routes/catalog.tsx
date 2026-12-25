import { createFileRoute } from '@tanstack/react-router'
import { CatalogPage } from '@/components/public/catalog-page'

// Public: outside the console layout and its admin sign-in.
export const Route = createFileRoute('/catalog')({
  head: () => ({ meta: [{ title: 'Models · Kiro Gateway' }] }),
  component: CatalogPage,
})
