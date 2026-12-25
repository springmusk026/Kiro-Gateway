/** Setup text for each client. `think` asks for thinking the way that client does natively. */
export function buildSnippets({ base, key: k, model: m, fast, think }: { base: string; key: string; model: string; fast: string; think: boolean }) {
  return {
    ccShell: `export ANTHROPIC_BASE_URL="${base}"
export ANTHROPIC_AUTH_TOKEN="${k}"
export ANTHROPIC_MODEL="${m}"
export ANTHROPIC_SMALL_FAST_MODEL="${fast}"${think ? '\nexport MAX_THINKING_TOKENS=16000' : ''}
claude`,
    ccJson: JSON.stringify(
      {
        env: {
          ANTHROPIC_BASE_URL: base,
          ANTHROPIC_AUTH_TOKEN: k,
          ANTHROPIC_MODEL: m,
          ANTHROPIC_SMALL_FAST_MODEL: fast,
          ...(think ? { MAX_THINKING_TOKENS: '16000' } : {}),
        },
      },
      null,
      2,
    ),
    codexToml: `# ~/.codex/config.toml
model = "${m}"
model_provider = "kiro"${think ? '\nmodel_reasoning_effort = "medium"' : ''}

[model_providers.kiro]
name = "Kiro Gateway"
base_url = "${base}/v1"
env_key = "KIRO_API_KEY"
wire_api = "responses"`,
    codexEnv: `export KIRO_API_KEY="${k}"
codex`,
    py: `from openai import OpenAI

client = OpenAI(base_url="${base}/v1", api_key="${k}")

resp = client.chat.completions.create(
    model="${m}",
    messages=[{"role": "user", "content": "Hello!"}],${think ? '\n    reasoning_effort="medium",' : ''}
)
print(resp.choices[0].message.content)`,
    ts: `import OpenAI from 'openai'

const client = new OpenAI({ baseURL: '${base}/v1', apiKey: '${k}' })

const resp = await client.chat.completions.create({
  model: '${m}',
  messages: [{ role: 'user', content: 'Hello!' }],${think ? "\n  reasoning_effort: 'medium'," : ''}
})
console.log(resp.choices[0].message.content)`,
    curlOpenai: `curl ${base}/v1/chat/completions \\
  -H "Authorization: Bearer ${k}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${m}",${think ? '\n    "reasoning_effort": "medium",' : ''}
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`,
    curlAnthropic: `curl ${base}/v1/messages \\
  -H "x-api-key: ${k}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${m}",
    "max_tokens": ${think ? '16000' : '1024'},${think ? '\n    "thinking": {"type": "enabled", "budget_tokens": 8000},' : ''}
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`,
    curlResponses: `curl ${base}/v1/responses \\
  -H "Authorization: Bearer ${k}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${m}",${think ? '\n    "reasoning": {"effort": "medium"},' : ''}
    "input": "Hello!"
  }'`,
  }
}
