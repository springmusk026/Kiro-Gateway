import { buildRequest, type ChatParams } from './stream'

/** The current request as a shell command, with the key left as $KIRO_API_KEY. */
export function curlCommand(params: ChatParams, origin: string): string {
  const { publicPath, body } = buildRequest(params)
  const headers = [
    ...(params.protocol === 'anthropic' ? ['x-api-key: $KIRO_API_KEY', 'anthropic-version: 2023-06-01'] : ['Authorization: Bearer $KIRO_API_KEY']),
    'Content-Type: application/json',
  ]
  return [
    `curl ${origin}${publicPath}`,
    ...headers.map((h) => `  -H "${h}"`),
    `  -d '${JSON.stringify(body).replace(/'/g, "'\\''")}'`,
  ].join(' \\\n')
}
