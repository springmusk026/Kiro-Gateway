import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './markdown'

const html = (text: string) => render(<Markdown text={text} />).container

describe('Markdown', () => {
  it('reads code inside bold, italic and link text', () => {
    const el = html('**bold `a*b`** and *see `x`* and [`strings` docs](https://pkg.go.dev/strings)')
    expect(el.querySelector('strong code')?.textContent).toBe('a*b')
    expect(el.querySelector('em code')?.textContent).toBe('x')
    expect(el.querySelector('a code')?.textContent).toBe('strings')
    expect(el.textContent).toBe('bold a*b and see x and strings docs')
  })

  it('leaves markers inside code and unfinished text alone', () => {
    expect(html('`**x**` and **half').textContent).toBe('**x** and **half')
  })

  it('never renders markup from a reply', () => {
    expect(html('**<img src=x>** [a](javascript:alert(1))').querySelector('img, a')).toBeNull()
  })
})
