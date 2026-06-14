import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  bindPmToken,
  login,
  register,
  validateLoginPayload,
  validateRegisterPayload,
} from '../auth'

afterEach(() => {
  // 每个用例结束后恢复全局 fetch，避免用例之间相互影响。
  vi.unstubAllGlobals()
})

/**
 * 构造符合后端 AgentResult 结构的 mock 响应。
 */
function mockApi(data) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, msg: 'success', data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('login behavior', () => {
  // 前端先做基础表单校验，避免空请求打到后端。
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

  // 验证码错误时不应调用后端登录接口。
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

  // 登录 API 需要确认字段映射正确：username -> account。
  it('posts login credentials to the backend auth endpoint', async () => {
    const fetchMock = mockApi({
      token: 'local-token',
      tokenType: 'Bearer',
      expiresIn: 86400,
      user: {
        userId: 1,
        username: 'admin',
        displayName: '管理员',
        status: 'ACTIVE',
        roles: ['ADMIN'],
        permissions: ['AI_CHAT'],
        pmTokenBound: false,
      },
    })

    const result = await login({
      username: 'admin',
      password: 'admin123456',
      captcha: 'ABCD',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/agent-pm/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ account: 'admin', password: 'admin123456' }),
      }),
    )
    expect(result.token).toBe('local-token')
    expect(result.userInfo.roles).toContain('ADMIN')
  })
})

describe('register behavior', () => {
  // 账号申请表单按字段顺序给用户提示。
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

  // 密码一致、验证码、服务协议是账号申请的关键前置校验。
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

  // 注册现在是“账号申请”，不会自动拿 token 登录。
  it('posts account applications without auto-login', async () => {
    const fetchMock = mockApi({
      userId: 2,
      username: 'agent-admin',
      displayName: 'agent-admin',
      email: 'agent@example.com',
      status: 'PENDING',
      roles: ['USER'],
      permissions: [],
      pmTokenBound: false,
    })

    const result = await register({
      username: 'agent-admin',
      email: 'agent@example.com',
      password: '123456',
      confirmPassword: '123456',
      captcha: 'ABCD',
      agreement: true,
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/agent-pm/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          username: 'agent-admin',
          password: '123456',
          displayName: 'agent-admin',
          email: 'agent@example.com',
        }),
      }),
    )
    expect(result.status).toBe('PENDING')
  })
})

describe('pm token behavior', () => {
  // PM token 单独绑定到当前会话，后端 AI 查询 PM 数据时会读取它。
  it('binds pm token through the backend auth endpoint', async () => {
    const fetchMock = mockApi({
      userId: 1,
      username: 'admin',
      displayName: '管理员',
      status: 'ACTIVE',
      roles: ['ADMIN'],
      permissions: ['AI_CHAT'],
      pmTokenBound: true,
    })

    const result = await bindPmToken('Bearer pm-token')

    expect(fetchMock).toHaveBeenCalledWith(
      '/agent-pm/auth/pm-token',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ pmToken: 'Bearer pm-token' }),
      }),
    )
    expect(result.pmTokenBound).toBe(true)
  })
})
