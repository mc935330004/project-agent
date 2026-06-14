<template>
  <section class="assistant-module" aria-label="智能助手聊天">
    <div class="chat-surface">
      <aside class="conversation-panel" aria-label="智能助手会话记录">
        <header class="conversation-header">
          <p>AI ASSISTANT</p>
          <h2>智能助手</h2>
          <span>项目协作、成员权限与 PM 授权问答</span>
        </header>

        <el-button class="new-chat-button" type="primary" @click="resetChat">新建对话</el-button>

        <section class="history-section">
          <div class="history-heading">
            <strong>聊天记录</strong>
            <span>{{ archivedConversations.length }} 条</span>
          </div>

          <div class="history-list">
            <div
              v-for="item in historyItems"
              :key="item.id"
              class="history-item"
              :class="{ 'is-active': item.id === activeConversationId }"
            >
              <button class="history-open" type="button" @click="loadConversation(item)">
                <strong>{{ item.title }}</strong>
                <span>{{ item.summary }}</span>
                <small>{{ item.time }}</small>
              </button>
              <button
                v-if="item.removable"
                class="history-delete"
                type="button"
                :aria-label="`删除${item.title}`"
                @click="deleteConversation(item.id)"
              >
                删除
              </button>
            </div>
            <p v-if="historyItems.length === 1" class="empty-history">暂无历史记录</p>
          </div>
        </section>

        <section class="assistant-note">
          <strong>当前能力</strong>
          <p>已接入后端智能助手流式接口，回复会按服务端推送逐段展示。</p>
        </section>
      </aside>

      <section class="chat-main" aria-label="智能助手对话窗口">
        <main ref="messageListRef" class="message-list" aria-live="polite">
          <section v-if="messages.length === 0" class="empty-chat">
            <div class="assistant-mark">AI</div>
            <h3>有什么可以帮你处理？</h3>
            <p>可以询问成员权限、Agent 项目协作流程、PM Token 授权说明，或让助手整理下一步操作。</p>
            <div class="prompt-grid">
              <button
                v-for="prompt in suggestedPrompts"
                :key="prompt"
                type="button"
                @click="sendPrompt(prompt)"
              >
                {{ prompt }}
              </button>
            </div>
          </section>

          <article
            v-for="message in messages"
            :key="message.id"
            class="message-row"
            :class="`is-${message.role}`"
          >
            <div class="message-avatar">{{ message.role === 'assistant' ? 'AI' : currentUserInitial }}</div>
            <div class="message-bubble" :class="{ 'is-streaming': message.streaming }">
              <p v-if="message.content">{{ message.content }}</p>
              <div v-if="message.streaming && !message.content" class="typing-bubble">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <span v-if="message.streaming && message.content" class="stream-cursor"></span>
            </div>
          </article>
        </main>

        <footer class="composer-wrap">
          <form class="composer" @submit.prevent="sendMessage">
            <el-input
              v-model="draftMessage"
              class="composer-input"
              type="textarea"
              :autosize="{ minRows: 1, maxRows: 5 }"
              resize="none"
              placeholder="给智能助手发送消息"
              @keydown.enter.exact.prevent="sendMessage"
            />
            <el-button
              class="send-button"
              type="primary"
              native-type="submit"
              :disabled="!canSend"
              :loading="replying"
            >
              发送
            </el-button>
          </form>
        </footer>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'

import { streamAssistantChat } from '@/api/chat'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const currentUserInitial = computed(() => {
  const name = authStore.userInfo?.name || authStore.userInfo?.username || '我'
  return name.slice(0, 1)
})

const suggestedPrompts = [
  '帮我说明 PM Token 授权规则',
  '如何给新成员分配项目经理角色？',
  '梳理一下 Agent 项目成员权限',
  '待审核成员应该怎么处理？',
]

const archivedConversations = ref([
  {
    id: 'history-token',
    title: 'PM Token 授权说明',
    summary: '当前账号绑定规则与使用边界',
    time: '今天 09:30',
    messages: [
      {
        id: 'history-token-user',
        role: 'user',
        content: 'PM Token 可以给其他成员代填吗？',
      },
      {
        id: 'history-token-assistant',
        role: 'assistant',
        content: '不建议代填。PM Token 只绑定当前登录账号，用于当前会话访问 PM 系统能力，避免管理员替其他成员写入敏感授权。',
      },
    ],
  },
  {
    id: 'history-role',
    title: '新成员角色分配',
    summary: '待审核成员到项目经理角色',
    time: '昨天 18:21',
    messages: [
      {
        id: 'history-role-user',
        role: 'user',
        content: '新成员审核通过后怎么分配项目经理角色？',
      },
      {
        id: 'history-role-assistant',
        role: 'assistant',
        content: '先确认账号状态为启用，再在成员详情中勾选项目经理角色并保存。待审核成员应先完成账号审核，再开放角色配置。',
      },
    ],
  },
])

const activeConversationId = ref('current')
const messages = ref([])
const draftMessage = ref('')
const replying = ref(false)
const messageListRef = ref(null)
let activeStreamController = null
let streamRenderTimer = null
let streamRenderQueue = ''
let streamRenderDoneResolver = null

// 控制前端打字机渲染速度：后端即使一次推送较大文本，页面也会稳定按流式节奏展示。
const STREAM_RENDER_INTERVAL_MS = 18
const STREAM_RENDER_BATCH_SIZE = 3

const historyItems = computed(() => [
  {
    id: 'current',
    title: '新的助手对话',
    summary: activeConversationId.value === 'current' && messages.value.length > 0
      ? `${messages.value.length} 条消息，继续当前问题`
      : '从空白会话开始提问',
    time: activeConversationId.value === 'current' && messages.value.length > 0 ? '刚刚' : '新建',
    messages: [],
  },
  ...archivedConversations.value.map((item) => ({
    ...item,
    removable: true,
  })),
])

const canSend = computed(() => draftMessage.value.trim().length > 0 && !replying.value)

function sendPrompt(prompt) {
  draftMessage.value = prompt
  void sendMessage()
}

async function sendMessage() {
  const content = draftMessage.value.trim()
  if (!content || replying.value) {
    return
  }

  const assistantMessage = {
    id: `${Date.now()}-assistant`,
    role: 'assistant',
    content: '',
    streaming: true,
  }

  messages.value.push({
    id: `${Date.now()}-user`,
    role: 'user',
    content,
  })
  messages.value.push(assistantMessage)
  draftMessage.value = ''
  replying.value = true
  scrollToBottom()

  activeStreamController = new AbortController()

  try {
    await streamAssistantChat(content, {
      signal: activeStreamController.signal,
      onChunk(chunk) {
        // 每收到一个后端流式片段，先放入前端渲染队列，再由打字机定时写入当前 AI 消息。
        enqueueAssistantChunk(assistantMessage, chunk)
        scrollToBottom()
      },
    })
    await waitForStreamRenderer(assistantMessage)

    if (!assistantMessage.content.trim()) {
      assistantMessage.content = '后端暂未返回内容，请稍后重试。'
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      return
    }

    // 如果异常发生时队列里还有已收到的文本，先写到页面，避免用户看到的内容丢失。
    flushStreamRenderer(assistantMessage)

    if (assistantMessage.content.trim()) {
      ElMessage.warning('流式连接已结束，页面已保留当前收到的回复内容。')
      return
    }

    const errorMessage = error.message || '聊天请求失败，请稍后重试。'
    assistantMessage.content = errorMessage
    ElMessage.error(errorMessage)
  } finally {
    assistantMessage.streaming = false
    replying.value = false
    activeStreamController = null
    scrollToBottom()
  }
}

function resetChat() {
  abortActiveStream()
  activeConversationId.value = 'current'
  messages.value = []
  draftMessage.value = ''
  replying.value = false
  scrollToBottom()
}

function loadConversation(item) {
  abortActiveStream()
  activeConversationId.value = item.id
  draftMessage.value = ''
  replying.value = false
  messages.value = item.messages.map((message) => ({ ...message, streaming: false }))
  scrollToBottom()
}

function deleteConversation(id) {
  const deleteIndex = archivedConversations.value.findIndex((item) => item.id === id)
  if (deleteIndex === -1) {
    return
  }

  archivedConversations.value.splice(deleteIndex, 1)
  if (activeConversationId.value === id) {
    resetChat()
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (messageListRef.value) {
      messageListRef.value.scrollTop = messageListRef.value.scrollHeight
    }
  })
}

function enqueueAssistantChunk(message, chunk) {
  if (!chunk) {
    return
  }

  streamRenderQueue += chunk
  startStreamRenderer(message)
}

function startStreamRenderer(message) {
  if (streamRenderTimer) {
    return
  }

  streamRenderTimer = window.setInterval(() => {
    if (!streamRenderQueue) {
      stopStreamRenderer()
      return
    }

    const nextText = streamRenderQueue.slice(0, STREAM_RENDER_BATCH_SIZE)
    streamRenderQueue = streamRenderQueue.slice(STREAM_RENDER_BATCH_SIZE)
    message.content += nextText
    scrollToBottom()

    if (!streamRenderQueue) {
      stopStreamRenderer()
    }
  }, STREAM_RENDER_INTERVAL_MS)
}

function waitForStreamRenderer(message) {
  if (!streamRenderQueue && !streamRenderTimer) {
    return Promise.resolve()
  }

  startStreamRenderer(message)
  return new Promise((resolve) => {
    streamRenderDoneResolver = resolve
  })
}

function flushStreamRenderer(message) {
  if (streamRenderQueue) {
    message.content += streamRenderQueue
    streamRenderQueue = ''
    scrollToBottom()
  }
  stopStreamRenderer()
}

function stopStreamRenderer() {
  if (streamRenderTimer) {
    window.clearInterval(streamRenderTimer)
    streamRenderTimer = null
  }

  if (streamRenderDoneResolver) {
    streamRenderDoneResolver()
    streamRenderDoneResolver = null
  }
}

function resetStreamRenderer() {
  streamRenderQueue = ''
  stopStreamRenderer()
}

function abortActiveStream() {
  if (!activeStreamController) {
    resetStreamRenderer()
    return
  }

  // 切换会话或新建会话时取消上一个流，避免旧回复继续写入当前页面。
  activeStreamController.abort()
  activeStreamController = null
  resetStreamRenderer()
}

onBeforeUnmount(() => {
  abortActiveStream()
})
</script>

<style scoped>
.assistant-module {
  min-height: calc(100dvh - 142px);
}

.chat-surface {
  display: grid;
  min-height: calc(100dvh - 142px);
  grid-template-columns: 242px minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 16px 46px rgba(15, 23, 42, 0.08);
}

.conversation-panel {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  gap: 14px;
  min-width: 0;
  padding: 18px 16px;
  border-right: 1px solid #e2e8f0;
  background:
    linear-gradient(180deg, rgba(240, 253, 250, 0.68), rgba(248, 250, 252, 0.96)),
    #f8fafc;
}

.conversation-header p,
.conversation-header h2,
.conversation-header span,
.empty-chat h3,
.empty-chat p,
.message-bubble p,
.assistant-note p,
.history-heading {
  margin: 0;
}

.conversation-header p {
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.conversation-header h2 {
  margin-top: 7px;
  color: #0f172a;
  font-size: 20px;
  line-height: 1.25;
}

.conversation-header span {
  display: block;
  margin-top: 8px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.5;
}

.new-chat-button {
  width: 100%;
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: #0f766e;
  font-weight: 800;
}

.new-chat-button:hover,
.new-chat-button:focus-visible {
  background: #115e59;
}

.history-section {
  min-height: 0;
}

.history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #0f172a;
  font-size: 13px;
}

.history-heading span {
  color: #94a3b8;
  font-size: 12px;
}

.history-list {
  display: grid;
  gap: 8px;
  max-height: 100%;
  overflow: auto;
  margin-top: 10px;
  padding-right: 2px;
}

.history-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px;
  align-items: start;
  width: 100%;
  padding: 10px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  color: inherit;
  background: rgba(255, 255, 255, 0.88);
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;
}

.history-item:hover,
.history-item.is-active {
  border-color: #14b8a6;
  background: #f0fdfa;
  box-shadow: 0 10px 24px rgba(15, 118, 110, 0.12);
  transform: translateY(-1px);
}

.history-open {
  display: grid;
  gap: 5px;
  min-width: 0;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.history-open strong {
  overflow: hidden;
  color: #0f172a;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-open span {
  display: -webkit-box;
  overflow: hidden;
  color: #64748b;
  font-size: 12px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.history-open small {
  color: #94a3b8;
  font-size: 11px;
}

.history-delete {
  padding: 2px 4px;
  border: 0;
  border-radius: 6px;
  color: #94a3b8;
  background: transparent;
  cursor: pointer;
  font-size: 12px;
  line-height: 1.4;
  opacity: 0;
  transition:
    color 0.18s ease,
    background 0.18s ease,
    opacity 0.18s ease;
}

.history-item:hover .history-delete,
.history-item.is-active .history-delete,
.history-delete:focus-visible {
  opacity: 1;
}

.history-delete:hover,
.history-delete:focus-visible {
  color: #dc2626;
  background: #fee2e2;
}

.empty-history {
  margin: 4px 0 0;
  padding: 10px;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
}

.assistant-note {
  padding: 12px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.78);
}

.assistant-note strong {
  color: #0f766e;
  font-size: 12px;
}

.assistant-note p {
  margin-top: 6px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.55;
}

.chat-main {
  display: grid;
  min-width: 0;
  grid-template-rows: minmax(0, 1fr) auto;
}

.message-list {
  overflow: auto;
  padding: 42px 30px 28px;
}

.empty-chat {
  display: grid;
  max-width: 760px;
  min-height: 420px;
  align-content: center;
  justify-items: center;
  margin: 0 auto;
  text-align: center;
}

.assistant-mark {
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  border-radius: 14px;
  color: #0f766e;
  background: #ccfbf1;
  font-weight: 900;
}

.empty-chat h3 {
  margin-top: 18px;
  color: #0f172a;
  font-size: 28px;
  line-height: 1.2;
}

.empty-chat p {
  max-width: 560px;
  margin-top: 10px;
  color: #64748b;
  font-size: 14px;
  line-height: 1.7;
}

.prompt-grid {
  display: grid;
  width: min(720px, 100%);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 24px;
}

.prompt-grid button {
  min-height: 48px;
  padding: 12px 14px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  color: #334155;
  background: #fff;
  cursor: pointer;
  font-weight: 700;
  text-align: left;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

.prompt-grid button:hover {
  border-color: #14b8a6;
  background: #f0fdfa;
  transform: translateY(-1px);
}

.message-row {
  display: grid;
  max-width: 860px;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 12px;
  margin: 0 auto 20px;
}

.message-row.is-user {
  grid-template-columns: minmax(0, 1fr) 34px;
}

.message-row.is-user .message-avatar {
  grid-column: 2;
  grid-row: 1;
  color: #fff;
  background: #0f766e;
}

.message-row.is-user .message-bubble {
  grid-column: 1;
  justify-self: end;
  color: #fff;
  background: #0f172a;
}

.message-avatar {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
  font-size: 12px;
  font-weight: 900;
}

.message-bubble {
  max-width: 720px;
  padding: 12px 14px;
  border-radius: 12px;
  color: #0f172a;
  background: #f8fafc;
  font-size: 14px;
  line-height: 1.7;
}

.message-bubble p {
  white-space: pre-wrap;
}

.message-bubble.is-streaming {
  border: 1px solid #ccfbf1;
}

.typing-bubble {
  display: inline-flex;
  width: fit-content;
  gap: 5px;
  align-items: center;
}

.typing-bubble span {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #94a3b8;
  animation: pulse 1s infinite ease-in-out;
}

.stream-cursor {
  display: inline-block;
  width: 7px;
  height: 16px;
  margin-left: 2px;
  border-radius: 999px;
  background: #0f766e;
  vertical-align: -2px;
  animation: blink 1s infinite;
}

.typing-bubble span:nth-child(2) {
  animation-delay: 0.12s;
}

.typing-bubble span:nth-child(3) {
  animation-delay: 0.24s;
}

.composer-wrap {
  padding: 16px 24px 18px;
  border-top: 1px solid #e2e8f0;
  background: rgba(255, 255, 255, 0.96);
}

.composer {
  display: grid;
  max-width: 860px;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: end;
  margin: 0 auto;
  padding: 10px;
  border: 1px solid #dbe4ee;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
}

.composer-input :deep(.el-textarea__inner) {
  min-height: 40px !important;
  padding: 10px 12px;
  border: 0;
  box-shadow: none;
  color: #0f172a;
  line-height: 1.6;
}

.send-button {
  min-height: 40px;
  border: 0;
  border-radius: 10px;
  background: #0f766e;
  font-weight: 800;
}

.send-button:hover,
.send-button:focus-visible {
  background: #115e59;
}

@keyframes pulse {
  0%,
  80%,
  100% {
    opacity: 0.35;
    transform: translateY(0);
  }

  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

@keyframes blink {
  0%,
  45% {
    opacity: 1;
  }

  46%,
  100% {
    opacity: 0;
  }
}
</style>
