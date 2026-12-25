import { describe, expect, it } from 'vitest'
import { exampleReply } from './thinking-tab'

const reply = (...a: Parameters<typeof exampleReply>) => JSON.parse(exampleReply(...a))

describe('thinking example', () => {
  it('shows OpenAI thinking in its own field or in tags', () => {
    expect(Object.keys(reply('openai', 'reasoning_content', true))).toEqual(['reasoning_content', 'content'])
    expect(reply('openai', 'thinking', true).content).toMatch(/^<thinking>.+<\/thinking>/)
    expect(reply('openai', 'think', true).content).toMatch(/^<think>.+<\/think>/)
  })

  it('shows Anthropic thinking as a block, in tags or as plain text', () => {
    expect(reply('claude', 'thinking', true).map((b: { type: string }) => b.type)).toEqual(['thinking', 'text'])
    expect(reply('claude', 'think', true)[0].text).toMatch(/^<think>/)
    expect(reply('claude', 'reasoning_content', true)).toHaveLength(1)
  })

  it('leaves thinking out when no request thinks', () => {
    expect(reply('openai', 'reasoning_content', false)).toEqual({ content: 'It is 42.' })
    expect(reply('claude', 'thinking', false)).toHaveLength(1)
  })
})
