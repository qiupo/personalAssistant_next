import { ProviderFactory } from '@/models/providers';
import { MemoryType } from './types';

export class MemoryExtractor {
  /**
   * 从对话中提取记忆
   */
  async extractMemories(
    conversation: Array<{ role: 'user' | 'assistant'; content: string }>,
    options?: {
      maxMemories?: number;
      minConfidence?: number;
    }
  ): Promise<Array<{ type: MemoryType; content: string; importance: number; confidence: number }>> {
    // 构建提取提示词
    const prompt = this.buildExtractionPrompt(conversation);

    try {
      // 使用专门用于提取记忆的模型，如果没有配置则使用默认模型
      let provider = ProviderFactory.createFromEnv();

      // 检查是否配置了专用的记忆提取模型
      const memoryModelProvider = process.env.MEMORY_MODEL_PROVIDER;
      const memoryModelName = process.env.MEMORY_MODEL;

      if (memoryModelProvider && memoryModelName) {
        console.log('[MemoryExtractor] Using dedicated memory model:', {
          provider: memoryModelProvider,
          model: memoryModelName,
        });

        // 创建专用的提取模型配置
        const memoryModelConfig = {
          apiKey: process.env.OPENAI_API_KEY,
          baseURL: process.env.OPENAI_API_BASE_URL,
          model: memoryModelName,
          provider: memoryModelProvider as 'claude' | 'openai',
        };

        provider = ProviderFactory.createProvider(memoryModelProvider, memoryModelConfig);
      }

      const response = await provider.chat([
        {
          role: 'system',
          content: `你是一个专业的记忆提取助手。你的任务是从用户对话中提取有价值的记忆信息。

记忆类型：
- fact: 关于用户的事实信息（姓名、职业、年龄、所在地等）
- preference: 用户的偏好和喜好（喜欢的食物、音乐、电影等）
- experience: 用户的重要经历（参加过的事件、经历过的挑战等）
- decision: 用户做出的重要决定或计划

请严格按照以下JSON格式返回，不要添加任何其他内容：
[
  {
    "type": "fact|preference|experience|decision",
    "content": "记忆内容（简洁明确）",
    "importance": 1-10,
    "confidence": 1-10
  }
]

注意事项：
1. 只提取有实质意义的信息，忽略寒暄和无关内容
2. importance 表示这条信息的重要程度（1-10，10最重要）
3. confidence 表示你对提取准确性的信心（1-10，10最确定）
4. 避免提取过于琐碎的细节
5. 如果没有有价值的记忆，返回空数组 []
6. 重要：只返回JSON，不要使用思考标签（如 </think>），不要添加任何解释`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ]);

      // 解析 JSON 响应
      let memories: any[] = [];
      try {
        // 清理可能的多余内容
        let cleanedResponse = response.content
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();

        // 移除  标签及其内容（包括多行，贪婪匹配）
        cleanedResponse = cleanedResponse.replace(/<think>[\s\S]*?<\/think>/g, '');



        // 移除 [Thinking ...] 标签及其内容（如果存在）
        cleanedResponse = cleanedResponse.replace(/\[Thinking[^\]]*\]/gi, '');

        // 尝试提取 JSON 数组
        const jsonArrayMatch = cleanedResponse.match(/\[[\s\S]*\]/);
        if (jsonArrayMatch) {
          cleanedResponse = jsonArrayMatch[0];
        }

        console.log('[MemoryExtractor] Cleaned response:', cleanedResponse.substring(0, 200));

        memories = JSON.parse(cleanedResponse);
      } catch (parseError) {
        console.error('Failed to parse extracted memories:', parseError);
        console.error('Response content:', response.content);
        return [];
      }

      // 验证和过滤记忆
      const validMemories = memories
        .filter(m => this.isValidMemory(m))
        .filter(m => !options?.minConfidence || m.confidence >= options.minConfidence)
        .slice(0, options?.maxMemories || 10);

      return validMemories;
    } catch (error) {
      console.error('Memory extraction error:', error);
      return [];
    }
  }

  /**
   * 构建提取提示词
   */
  private buildExtractionPrompt(conversation: Array<{ role: 'user' | 'assistant'; content: string }>): string {
    const conversationText = conversation
      .map(msg => `${msg.role === 'user' ? '用户' : '助手'}: ${msg.content}`)
      .join('\n');

    return `请从以下对话中提取有价值的记忆信息：

${conversationText}

请返回JSON格式的记忆列表。`;
  }

  /**
   * 验证记忆对象是否有效
   */
  private isValidMemory(memory: any): boolean {
    const validTypes = ['fact', 'preference', 'experience', 'decision'];

    return (
      typeof memory === 'object' &&
      validTypes.includes(memory.type) &&
      typeof memory.content === 'string' &&
      memory.content.trim().length > 0 &&
      typeof memory.importance === 'number' &&
      memory.importance >= 1 &&
      memory.importance <= 10 &&
      typeof memory.confidence === 'number' &&
      memory.confidence >= 1 &&
      memory.confidence <= 10
    );
  }

  /**
   * 从单条消息中快速提取记忆
   */
  async extractFromMessage(
    userMessage: string,
    assistantMessage?: string
  ): Promise<Array<{ type: MemoryType; content: string; importance: number; confidence: number }>> {
    const conversation = [
      { role: 'user' as const, content: userMessage },
    ];

    if (assistantMessage) {
      conversation.push({ role: 'assistant' as const, content: assistantMessage });
    }

    return this.extractMemories(conversation, { maxMemories: 5 });
  }
}
