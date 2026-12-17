import assert from 'node:assert/strict'
import test from 'node:test'

import { Commands, isSessionControl } from '../lib/commands.js'
import { CommandRegistry } from '../lib/command-registry.js'

function store(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    get: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
    delete: (key) => values.delete(key),
  }
}

function inbound(text) {
  return {
    msgId: 'm1',
    conversationId: 'c1',
    conversationType: 'direct',
    senderStaffId: 'u1',
    senderNick: 'Raph',
    text,
    createAt: '1',
    sessionWebhook: 'https://example.test',
  }
}

test('文件排队选择并入时保留附件任务，不发送空 steering 或跳过下载', async () => {
  const replies = []
  let skipped = false,
    steered = false
  const commands = new Commands({
    agents: {
      get: () => ({
        status: 'running',
        steer() {
          steered = true
        },
      }),
    },
    outbound: {
      async sendMarkdown(_msg, _title, text) {
        replies.push(text)
        return true
      },
    },
    bindings: store({ c1: 'session' }),
    modelOverrides: store(),
    queue: { depth: () => 1 },
    markdownTitle: 'DSH',
    log() {},
  })
  commands.markBusyNotice('c1', {
    queuedMsg: { ...inbound(''), contentParts: [{ type: 'file', downloadCode: 'fixture', fileName: 'file.pdf' }] },
    skip() {
      skipped = true
    },
    started: () => false,
  })
  assert.equal(await commands.handle(inbound('2')), true)
  assert.equal(skipped, false)
  assert.equal(steered, false)
  assert.match(replies.at(-1), /已保留排队/)
})

test('/new 取消运行中的旧 Agent 后解除会话绑定', async () => {
  const sent = []
  const bindings = store({ c1: 'session-1' })
  let cancelled = 0
  let cleared = 0
  const commands = new Commands({
    agents: {
      get: (id) =>
        id === 'session-1'
          ? {
              status: 'running',
              cancel: () => {
                cancelled++
              },
            }
          : undefined,
    },
    outbound: {
      async sendMarkdown(_webhook, _title, text) {
        sent.push(text)
        return true
      },
    },
    bindings,
    modelOverrides: store(),
    queue: {
      depth: () => 0,
      clear: () => {
        cleared++
      },
    },
    defaultModel: () => ({ provider: 'p', model: 'm' }),
    connectorStatus: () => ['管理员：已绑定', 'AI Card：已降级'],
    markdownTitle: 'DSH',
    log() {},
  })
  commands.markBusyNotice('c1', { queuedMsg: inbound('旧排队消息'), skip() {} })

  assert.equal(await commands.handle(inbound('/new')), true)
  assert.equal(cancelled, 1)
  assert.equal(cleared, 1)
  assert.equal(bindings.get('c1'), undefined)
  assert.match(sent[0], /上下文已清空/)
  assert.equal(await commands.handle(inbound('1')), false)
})

test('等待交互时 /new 和 /stop 必须先走会话控制而不是作为问题答案', () => {
  assert.equal(isSessionControl('/new'), true)
  assert.equal(isSessionControl(' /stop '), true)
  assert.equal(isSessionControl('/help'), false)
  assert.equal(isSessionControl('1'), false)
})

test('/status 包含 Connector 安全和载体状态', async () => {
  const sent = []
  const commands = new Commands({
    agents: { get: () => undefined },
    outbound: {
      async sendMarkdown(_webhook, _title, text) {
        sent.push(text)
        return true
      },
    },
    bindings: store(),
    modelOverrides: store(),
    queue: { depth: () => 0, clear() {} },
    defaultModel: () => ({ provider: 'p', model: 'm' }),
    connectorStatus: () => ['管理员：已绑定', '允许群聊：0 个', 'AI Card：已降级', '敏感审批：fail-closed'],
    markdownTitle: 'DSH',
    log() {},
  })
  await commands.handle(inbound('/status'))
  assert.match(sent[0], /管理员：已绑定/)
  assert.match(sent[0], /AI Card：已降级/)
  assert.match(sent[0], /敏感审批：fail-closed/)
})

function registryHarness() {
  const sent = []
  const registry = new CommandRegistry()
  const commands = new Commands({
    agents: { get: () => undefined },
    outbound: {
      async sendMarkdown(_webhook, _title, text) {
        sent.push(text)
        return true
      },
    },
    bindings: store(),
    modelOverrides: store(),
    queue: { depth: () => 0, clear() {} },
    defaultModel: () => ({ provider: 'p', model: 'm' }),
    connectorStatus: () => [],
    registry,
    markdownTitle: 'DSH',
    log() {},
  })
  return { sent, registry, commands }
}

test('扩展命令命中即消费：透传 args 与回复通道', async () => {
  const { sent, registry, commands } = registryHarness()
  const seen = []
  registry.register({
    name: 'overleaf-create',
    description: '创建 Overleaf 项目',
    async handle(args, ctx) {
      seen.push({ args, scopeKey: ctx.scopeKey, msgId: ctx.msg.msgId })
      await ctx.reply(`已创建：${args}`)
    },
  })
  assert.equal(await commands.handle(inbound('/overleaf-create 论文 A'), 'c1'), true)
  assert.deepEqual(seen, [{ args: '论文 A', scopeKey: 'c1', msgId: 'm1' }])
  assert.deepEqual(sent, ['已创建：论文 A'])
})

test('扩展命令抛错时兜底回复错误文本，未注册命令仍提示未知', async () => {
  const { sent, registry, commands } = registryHarness()
  registry.register({
    name: 'boom',
    description: '会失败',
    async handle() {
      throw new Error('炸了')
    },
  })
  assert.equal(await commands.handle(inbound('/boom')), true)
  assert.match(sent.at(-1), /执行失败：炸了/)
  await commands.handle(inbound('/not-registered'))
  assert.match(sent.at(-1), /未知命令/)
})

test('内置命令名注册即抛错，/help 列出扩展命令', async () => {
  const { sent, registry, commands } = registryHarness()
  assert.throws(() =>
    registry.register({
      name: 'help',
      description: '假的帮助',
      handle() {},
    }),
  )
  registry.register({
    name: 'overleaf-list',
    description: '列出 Overleaf 项目',
    handle() {},
  })
  await commands.handle(inbound('/help'))
  assert.match(sent.at(-1), /本清单/)
  assert.doesNotMatch(sent.at(-1), /假的帮助/)
  assert.match(sent.at(-1), /扩展命令/)
  assert.match(sent.at(-1), /\/overleaf-list` 列出 Overleaf 项目/)
})
