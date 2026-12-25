import { createFileRoute } from '@tanstack/react-router'
import { LogsPage } from '@/components/logs/logs-page'
import { validateLogsSearch } from '@/components/logs/search'

export const Route = createFileRoute('/_app/logs')({
  validateSearch: validateLogsSearch,
  component: LogsPage,
})
