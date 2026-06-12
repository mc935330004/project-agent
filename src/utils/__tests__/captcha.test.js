import { describe, expect, it } from 'vitest'

import { generateCaptcha, isCaptchaMatch } from '../captcha'

describe('captcha utilities', () => {
  it('generates a four-character captcha by default', () => {
    const captcha = generateCaptcha()

    expect(captcha).toMatch(/^[A-Z0-9]{4}$/)
  })

  it('matches captchas without case sensitivity', () => {
    expect(isCaptchaMatch('A7k9', 'a7K9')).toBe(true)
  })

  it('rejects empty or mismatched captcha values', () => {
    expect(isCaptchaMatch('', 'ABCD')).toBe(false)
    expect(isCaptchaMatch('WXYZ', 'ABCD')).toBe(false)
  })
})
