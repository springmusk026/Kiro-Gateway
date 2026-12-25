import { createFileRoute } from '@tanstack/react-router'
import { WelcomePage } from '@/components/public/welcome-page'

// Public: outside the console layout and its admin sign-in.
export const Route = createFileRoute('/welcome')({
  head: () => ({ meta: [{ title: 'Kiro Gateway' }] }),
  component: WelcomePage,
})
