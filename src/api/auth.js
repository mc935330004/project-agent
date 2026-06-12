import { isCaptchaMatch } from '@/utils/captcha'

const DEMO_USER = {
  username: 'admin',
  password: '123456',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateLoginPayload(payload, expectedCaptcha) {
  const username = payload?.username?.trim()
  const password = payload?.password
  const captcha = payload?.captcha?.trim()

  if (!username) {
    return {
      valid: false,
      message: '请输入用户名',
    }
  }

  if (!password) {
    return {
      valid: false,
      message: '请输入密码',
    }
  }

  if (!captcha) {
    return {
      valid: false,
      message: '请输入验证码',
    }
  }

  if (expectedCaptcha && !isCaptchaMatch(captcha, expectedCaptcha)) {
    return {
      valid: false,
      message: '验证码错误',
    }
  }

  return {
    valid: true,
    message: '',
  }
}

export function validateRegisterPayload(payload, expectedCaptcha) {
  const username = payload?.username?.trim()
  const email = payload?.email?.trim()
  const password = payload?.password
  const confirmPassword = payload?.confirmPassword
  const captcha = payload?.captcha?.trim()

  if (!username) {
    return {
      valid: false,
      message: '请输入用户名',
    }
  }

  if (!email) {
    return {
      valid: false,
      message: '请输入邮箱',
    }
  }

  if (!EMAIL_PATTERN.test(email)) {
    return {
      valid: false,
      message: '请输入正确的邮箱地址',
    }
  }

  if (!password) {
    return {
      valid: false,
      message: '请输入密码',
    }
  }

  if (password.length < 6) {
    return {
      valid: false,
      message: '密码至少 6 位',
    }
  }

  if (!confirmPassword) {
    return {
      valid: false,
      message: '请再次输入密码',
    }
  }

  if (password !== confirmPassword) {
    return {
      valid: false,
      message: '两次输入的密码不一致',
    }
  }

  if (!captcha) {
    return {
      valid: false,
      message: '请输入验证码',
    }
  }

  if (expectedCaptcha && !isCaptchaMatch(captcha, expectedCaptcha)) {
    return {
      valid: false,
      message: '验证码错误',
    }
  }

  if (!payload?.agreement) {
    return {
      valid: false,
      message: '请先阅读并同意服务协议',
    }
  }

  return {
    valid: true,
    message: '',
  }
}

export function mockLogin(payload) {
  return new Promise((resolve, reject) => {
    globalThis.setTimeout(() => {
      if (payload.username !== DEMO_USER.username || payload.password !== DEMO_USER.password) {
        reject(new Error('用户名或密码错误'))
        return
      }

      resolve({
        token: `mock-token-${Date.now()}`,
        userInfo: {
          id: 1,
          name: payload.username,
          role: 'System Admin',
          platform: 'AI Agent Management Platform',
        },
      })
    }, 700)
  })
}

export function mockRegister(payload) {
  return new Promise((resolve) => {
    globalThis.setTimeout(() => {
      resolve({
        token: `register-token-${Date.now()}`,
        userInfo: {
          id: Date.now(),
          name: payload.username,
          email: payload.email,
          role: 'Agent Creator',
          platform: 'AI Agent Management Platform',
        },
      })
    }, 800)
  })
}
