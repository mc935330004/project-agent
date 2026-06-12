import { describe, expect, it } from 'vitest'

import { mockLogin, mockRegister, validateLoginPayload, validateRegisterPayload } from '../auth'

describe('login behavior', () => {
  it('requires username, password, and captcha', () => {
    expect(validateLoginPayload({ username: '', password: '', captcha: '' })).toEqual({
      valid: false,
      message: '请输入用户名',
    })
    expect(validateLoginPayload({ username: 'admin', password: '', captcha: '' })).toEqual({
      valid: false,
      message: '请输入密码',
    })
    expect(validateLoginPayload({ username: 'admin', password: '123456', captcha: '' })).toEqual({
      valid: false,
      message: '请输入验证码',
    })
  })

  it('returns captcha error before login when captcha does not match', () => {
    expect(
      validateLoginPayload(
        { username: 'admin', password: '123456', captcha: 'ABCD' },
        'WXYZ',
      ),
    ).toEqual({
      valid: false,
      message: '验证码错误',
    })
  })

  it('allows mock login with complete valid credentials', async () => {
    const result = await mockLogin({
      username: 'admin',
      password: '123456',
      captcha: 'ABCD',
    })

    expect(result.token).toBeTruthy()
    expect(result.userInfo.name).toBe('admin')
  })
})

describe('register behavior', () => {
  it('requires all register fields in order', () => {
    expect(validateRegisterPayload({})).toEqual({
      valid: false,
      message: '请输入用户名',
    })
    expect(validateRegisterPayload({ username: 'agent' })).toEqual({
      valid: false,
      message: '请输入邮箱',
    })
    expect(validateRegisterPayload({ username: 'agent', email: 'bad-email' })).toEqual({
      valid: false,
      message: '请输入正确的邮箱地址',
    })
    expect(validateRegisterPayload({ username: 'agent', email: 'agent@example.com' })).toEqual({
      valid: false,
      message: '请输入密码',
    })
  })

  it('requires matching passwords, captcha, and agreement', () => {
    expect(
      validateRegisterPayload({
        username: 'agent',
        email: 'agent@example.com',
        password: '123456',
        confirmPassword: '654321',
        captcha: 'ABCD',
        agreement: true,
      }),
    ).toEqual({
      valid: false,
      message: '两次输入的密码不一致',
    })

    expect(
      validateRegisterPayload(
        {
          username: 'agent',
          email: 'agent@example.com',
          password: '123456',
          confirmPassword: '123456',
          captcha: 'ABCD',
          agreement: true,
        },
        'WXYZ',
      ),
    ).toEqual({
      valid: false,
      message: '验证码错误',
    })

    expect(
      validateRegisterPayload(
        {
          username: 'agent',
          email: 'agent@example.com',
          password: '123456',
          confirmPassword: '123456',
          captcha: 'WXYZ',
          agreement: false,
        },
        'WXYZ',
      ),
    ).toEqual({
      valid: false,
      message: '请先阅读并同意服务协议',
    })
  })

  it('allows mock register with complete valid payload', async () => {
    const result = await mockRegister({
      username: 'agent-admin',
      email: 'agent@example.com',
      password: '123456',
      confirmPassword: '123456',
      captcha: 'ABCD',
      agreement: true,
    })

    expect(result.token).toBeTruthy()
    expect(result.userInfo.name).toBe('agent-admin')
    expect(result.userInfo.email).toBe('agent@example.com')
  })
})
