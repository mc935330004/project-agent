const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateCaptcha(length = 4) {
  return Array.from({ length }, () => {
    const index = Math.floor(Math.random() * CAPTCHA_CHARS.length)
    return CAPTCHA_CHARS[index]
  }).join('')
}

export function normalizeCaptcha(value) {
  return String(value || '').trim().toUpperCase()
}

export function isCaptchaMatch(input, expected) {
  const inputValue = normalizeCaptcha(input)
  const expectedValue = normalizeCaptcha(expected)

  if (!inputValue || !expectedValue) {
    return false
  }

  return inputValue === expectedValue
}
