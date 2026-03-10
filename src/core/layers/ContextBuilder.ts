import { memoryManager } from '../memory/MemoryManager';
import { Message } from '@/models/types';

export class ContextBuilder {
  /**
   * 构建对话上下文（包含相关记忆）
   */
  async buildContext(
    currentMessage: string,
    conversationHistory: Message[],
    options?: {
      maxMemories?: number;
      maxContextTokens?: number;
      enableVectorSearch?: boolean;
    }
  ): Promise<{
    systemPrompt: string;
    memories: string;
    context: string;
  }> {
    const maxMemories = options?.maxMemories || 10;
    const maxContextTokens = options?.maxContextTokens || 2000;

    // 1. 检索相关记忆
    let memoryContext = '';
    try {
      if (options?.enableVectorSearch !== false) {
        console.log('[ContextBuilder] Retrieving memories for query:', currentMessage);
        memoryContext = await memoryManager.getContext(currentMessage, maxContextTokens);
        console.log('[ContextBuilder] Retrieved memory context:', memoryContext ? memoryContext.substring(0, 200) : 'No memories found');
        if (memoryContext) {
          console.log('[ContextBuilder] Total memory context length:', memoryContext.length);
        }
      }
    } catch (error) {
      console.warn('[ContextBuilder] Memory retrieval failed:', error);
      // 记忆检索失败时，不影响主流程
    }

    // 2. 检查是否需要压缩对话历史
    const compressedHistory = await this.compressHistoryIfNeeded(conversationHistory);

    // 3. 构建系统提示词
    const systemPrompt = this.buildSystemPrompt();

    // 4. 构建完整上下文
    const context = this.assembleContext(systemPrompt, memoryContext, compressedHistory);

    return {
      systemPrompt,
      memories: memoryContext,
      context,
    };
  }

  /**
   * 压缩对话历史（如果超过一定长度）
   */
  private async compressHistoryIfNeeded(history: Message[]): Promise<Message[]> {
    const MAX_HISTORY_TOKENS = 12000; // 最大历史token数（15000上下文 - 3000系统提示和记忆）
    const COMPRESSION_THRESHOLD = 10000; // 压缩阈值

    // 估算token数（粗略估算：中文约1.5字符=1token，英文约4字符=1token）
    let totalTokens = 0;
    for (const msg of history) {
      // 简单估算：中文字符*0.7 + 其他字符*0.25
      const chineseChars = (msg.content.match(/[\u4e00-\u9fa5]/g) || []).length;
      const otherChars = msg.content.length - chineseChars;
      const msgTokens = chineseChars * 0.7 + otherChars * 0.25;
      totalTokens += msgTokens;
    }

    console.log('[ContextBuilder] History tokens estimated:', totalTokens);

    // 如果未超过阈值，直接返回
    if (totalTokens < COMPRESSION_THRESHOLD) {
      return history;
    }

    console.log('[ContextBuilder] History exceeds compression threshold, compressing...');

    // 压缩策略：保留最近N条消息，早期的消息总结
    const recentMessages = history.slice(-20); // 保留最近20条

    // 如果有更早的消息，进行总结
    if (history.length > 20) {
      const earlyMessages = history.slice(0, -20);

      // 构建总结文本
      const summary = this.buildHistorySummary(earlyMessages);

      console.log('[ContextBuilder] Early messages compressed into summary:', summary.length, 'chars');

      // 将总结作为一条系统消息插入
      return [
        {
          role: 'system',
          content: `[早期对话总结]\n${summary}`,
        },
        ...recentMessages,
      ];
    }

    return recentMessages;
  }

  /**
   * 构建历史对话总结
   */
  private buildHistorySummary(messages: Message[]): string {
    const summaries: string[] = [];

    for (const msg of messages) {
      const roleLabel = msg.role === 'user' ? '用户' : '助手';
      // 截断过长的消息
      const content = msg.content.length > 50
        ? msg.content.substring(0, 50) + '...'
        : msg.content;
      summaries.push(`${roleLabel}: ${content}`);
    }

    return summaries.join('\n');
  }

  /**
   * 构建系统提示词
   */
  private buildSystemPrompt(): string {
    return `你是一个智能个人助手，具有长期记忆能力。

你的特点：
1. 能够记住用户的重要信息、偏好和经历
2. 能够根据历史对话提供个性化的回应
3. 始终保持友好、专业的态度
4. 在适当时候引用你记得的信息
5. 你始终使用中文进行思考和回复

重要：
- 你的思考过程（thinking）必须使用中文
- 回复时如果记得相关信息，必须自然地引用它
- 如果不确定信息，不要编造
- 保持对话的连贯性和个性化`;
  }

  /**
   * 组装完整上下文
   */
  private assembleContext(
    systemPrompt: string,
    memoryContext: string,
    conversationHistory: Message[]
  ): string {
    const parts: string[] = [];

    // 系统提示词
    parts.push(systemPrompt);

    // 记忆上下文
    if (memoryContext) {
      parts.push(`\n【用户相关信息】\n${memoryContext}\n`);
    }

    // 对话历史（最近几轮）
    if (conversationHistory.length > 0) {
      const recentHistory = conversationHistory.slice(-10); // 只保留最近10轮
      parts.push('\n【对话历史】');

      for (const msg of recentHistory) {
        const roleLabel = msg.role === 'user' ? '用户' : '助手';
        parts.push(`${roleLabel}: ${msg.content}`);
      }
    }

    return parts.join('\n');
  }

  /**
   * 从对话消息中构建适合发送给 AI 的消息数组
   */
  buildMessages(
    userMessage: string,
    context: string,
    conversationHistory: Message[]
  ): Message[] {
    const messages: Message[] = [];

    // 添加系统消息
    messages.push({
      role: 'system',
      content: context,
    });

    // 添加历史对话（已经包含在系统消息中，这里可以选择是否重复）
    // 为了避免重复，如果历史对话已经在系统消息中，这里就不添加了

    // 添加当前用户消息
    messages.push({
      role: 'user',
      content: userMessage,
    });

    return messages;
  }
}

export const contextBuilder = new ContextBuilder();
