/**
 * 扩展命令注册表：让同进程的其他 Cordis 插件向钉钉机器人注册斜杠命令。
 *
 * 注册的命令在 owner 授权与群白名单之后、内置命令之前匹配（内置命令名优先，
 * 不可遮蔽），命中即消费，不会进入模型会话。注册入口经 ctx 的
 * `dingtalkCommands` 服务暴露（见 index.ts 的 ctx.reflect.provide），
 * 注册方插件卸载时调用 register 返回的 disposer 即可。
 */
import type { InboundMessage } from './stream.js'

/**
 * 内置命令名（带斜杠）：扩展命令不可遮蔽。与 commands.ts 中 handle() 的
 * switch 分支保持同步——新增内置命令时需同步扩充本集合。
 */
export const RESERVED_COMMAND_NAMES = new Set(['/help', '/status', '/new', '/stop', '/model', '/ws', '/cd'])

/** 一条扩展命令的定义。name 不带前导斜杠，例如 `overleaf-create`。 */
export interface DingtalkCommandDefinition {
  name: string
  /** 在 /help 的「扩展命令」区展示的一行说明。 */
  description: string
  /**
   * 处理一条以 `/<name>` 开头的消息。args 为去掉命令词后的剩余文本
   * （已按空白合并）。reply 以机器人口吻回复该消息所在会话。抛错时由
   * Commands 兜底回复错误文本，无需自行捕获。
   */
  handle(args: string, ctx: DingtalkCommandContext): Promise<void> | void
}

/** 扩展命令执行时拿到的上下文。 */
export interface DingtalkCommandContext {
  msg: InboundMessage
  scopeKey?: string
  reply(text: string): Promise<void>
}

/** 命令注册表：同名重复注册抛错，保证命令来源唯一。 */
export class CommandRegistry {
  private readonly commands = new Map<string, DingtalkCommandDefinition>()

  /** 注册一条扩展命令，返回卸载函数。 */
  register(def: DingtalkCommandDefinition): () => void {
    const name = def.name.replace(/^\//, '')
    if (!/^[\w-]+$/.test(name)) {
      throw new Error(`扩展命令名仅允许字母、数字、下划线与连字符：${JSON.stringify(def.name)}`)
    }
    if (RESERVED_COMMAND_NAMES.has(`/${name}`)) {
      throw new Error(`扩展命令不可使用内置命令名：/${name}`)
    }
    if (this.commands.has(name)) {
      throw new Error(`扩展命令已注册：/${name}`)
    }
    this.commands.set(name, def)
    return () => {
      this.commands.delete(name)
    }
  }

  get(name: string): DingtalkCommandDefinition | undefined {
    return this.commands.get(name)
  }

  list(): DingtalkCommandDefinition[] {
    return [...this.commands.values()]
  }
}
