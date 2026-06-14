import { afterEach, describe, expect, it, vi } from 'vitest'

import { listMemberRoles, listMembers, normalizeMember, saveMemberConfig } from '../members'

afterEach(() => {
  // 每个用例结束后恢复 fetch 和本地缓存，避免 token 或 mock 状态串到下一个用例。
  if (typeof localStorage !== 'undefined') {
    localStorage.clear()
  }
  vi.unstubAllGlobals()
})

/**
 * 构造后端统一 AgentResult 响应。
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

describe('member api behavior', () => {
  // 成员列表请求需要把 ALL 状态过滤掉，只把真实状态和关键字传给后端。
  it('loads members with backend filters', async () => {
    const fetchMock = mockApi([
      {
        userId: 2,
        username: 'mc935330004',
        displayName: 'mc935330004',
        email: 'mengchuangwps@gmail.com',
        status: 'PENDING',
        roles: ['USER'],
        permissions: [],
        updatedAt: '2026-06-14T15:00:00',
      },
    ])

    const result = await listMembers({ status: 'PENDING', keyword: 'mc935' })

    expect(fetchMock.mock.calls[0][0]).toBe('/agent-pm/auth/admin/users?status=PENDING&keyword=mc935')
    expect(result[0]).toEqual(expect.objectContaining({
      id: 2,
      username: 'mc935330004',
      name: 'mc935330004',
      status: 'PENDING',
      roles: ['USER'],
    }))
  })

  // 保存成员配置时前端一次提交状态和角色，避免分两次请求造成半成功。
  it('saves member status and roles through one endpoint', async () => {
    vi.stubGlobal('localStorage', createLocalStorage())
    localStorage.setItem('agent_token', 'local-token')
    const fetchMock = mockApi({
      userId: 1,
      username: 'admin',
      displayName: '系统管理员',
      status: 'ACTIVE',
      roles: ['ADMIN', 'PM'],
      permissions: ['AUTH_ADMIN'],
    })

    const result = await saveMemberConfig(1, {
      status: 'ACTIVE',
      roleCodes: ['ADMIN', 'PM'],
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/agent-pm/auth/admin/users/1/config',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ status: 'ACTIVE', roleCodes: ['ADMIN', 'PM'] }),
      }),
    )
    expect(fetchMock.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer local-token')
    expect(result.roles).toEqual(['ADMIN', 'PM'])
  })

  // 角色列表直接来自后端 auth_role 表，前端只做展示字段兜底。
  it('loads assignable roles from backend', async () => {
    mockApi([
      { id: 1, code: 'ADMIN', name: '管理员', description: '全部权限' },
      { id: 2, code: 'VIEWER', name: '观察者', description: '' },
    ])

    const result = await listMemberRoles()

    expect(result).toEqual([
      { id: 1, code: 'ADMIN', name: '管理员', description: '全部权限' },
      { id: 2, code: 'VIEWER', name: '观察者', description: '暂无角色说明' },
    ])
  })

  // 后端缺少更新时间时，成员列表展示“未登录”，避免出现空白列。
  it('normalizes empty member fields safely', () => {
    expect(normalizeMember({ userId: 9, username: 'new-user' })).toEqual(expect.objectContaining({
      id: 9,
      name: 'new-user',
      email: '',
      status: 'PENDING',
      roles: [],
      permissions: [],
      lastActive: '未登录',
    }))
  })
})

/**
 * Node 测试环境没有浏览器 localStorage，这里用最小实现模拟 token 存取。
 */
function createLocalStorage() {
  const store = new Map()
  return {
    getItem: vi.fn((key) => store.get(key) || null),
    setItem: vi.fn((key, value) => store.set(key, String(value))),
    removeItem: vi.fn((key) => store.delete(key)),
    clear: vi.fn(() => store.clear()),
  }
}
