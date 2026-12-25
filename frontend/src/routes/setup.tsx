import { createFileRoute } from '@tanstack/react-router'
import { SetupPage } from '@/components/public/setup-page'

// Public: outside the console layout and its admin sign-in.
export const Route = createFileRoute('/setup')({
  head: () => ({ meta: [{ title: 'Connect a client · Kiro Gateway' }] }),
  component: SetupPage,
})
