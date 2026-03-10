import { memoryManager } from '@/core/memory/MemoryManager';

/**
 * 记忆技能编排器
 * 在AI对话前主动检索相关记忆
 */

export interface MemoryOrchestrationResult {
  shouldRetrieve: boolean;
  retrievedMemories: string;
  query?: string;
}

/**
 * 判断是否需要检索记忆
 */
function shouldRetrieveMemory(userMessage: string): boolean {
  const lowerMessage = userMessage.toLowerCase();

  // 需要检索的关键词模式
  const retrievalPatterns = [
    // 个人信息
    /我是|我的|名字|年龄|职业|工作|住址|地址/,
    // 偏好
    /喜欢|爱好|兴趣|偏好|爱吃什么|想吃什么/,
    // 经历
    /去过|做过|经历|记得|说过|讨论过/,
    // 时间和计划
    /几点|什么时候|明天|今天|后天|下周|计划|安排|上班|下班/,
    // 疑问词
    /吗\?|呢\?|什么|如何|怎么/,
  ];

  // 检查是否匹配任何模式
  for (const pattern of retrievalPatterns) {
    if (pattern.test(userMessage)) {
      console.log('[MemoryOrchestrator] Message matches retrieval pattern:', pattern);
      return true;
    }
  }

  return false;
}

/**
 * 从用户消息中提取检索关键词
 */
function extractSearchQuery(userMessage: string): string {
  // 移除常见的疑问词和标点
  let query = userMessage
    .replace(/你|我|他|她|它|们/g, '')
    .replace(/吗|呢|啊|呀|吧/g, '')
    .replace(/[？?!！，,。.]/g, '')
    .trim();

  // 如果太长，提取前10个字符
  if (query.length > 10) {
    query = query.substring(0, 10);
  }

  // 如果太短，使用完整消息
  if (query.length < 2) {
    query = userMessage.substring(0, 15);
  }

  console.log('[MemoryOrchestrator] Extracted query:', query);
  return query;
}

/**
 * 编排记忆检索流程
 */
export async function orchestrateMemoryRetrieval(
  userMessage: string
): Promise<MemoryOrchestrationResult> {
  console.log('[MemoryOrchestrator] Analyzing message:', userMessage);

  // 判断是否需要检索
  if (!shouldRetrieveMemory(userMessage)) {
    console.log('[MemoryOrchestrator] No retrieval needed');
    return {
      shouldRetrieve: false,
      retrievedMemories: '',
    };
  }

  // 提取检索关键词
  const query = extractSearchQuery(userMessage);

  try {
    console.log('[MemoryOrchestrator] Retrieving memories with query:', query);

    // 检索记忆
    const results = await memoryManager.retrieveMemories(query, {
      limit: 5,
      includeVectors: true,
      includeKeywords: true,
    });

    console.log('[MemoryOrchestrator] Retrieved memories count:', results.length);

    if (results.length === 0) {
      console.log('[MemoryOrchestrator] No memories found');
      return {
        shouldRetrieve: true,
        retrievedMemories: '',
        query,
      };
    }

    // 格式化记忆为可读文本
    const memoryText = results
      .map((r, index) => {
        const typeLabels = {
          fact: '事实',
          preference: '偏好',
          experience: '经历',
          decision: '决定',
        };
        return `${index + 1}. [${typeLabels[r.memory.type]}] ${r.memory.content}`;
      })
      .join('\n');

    console.log('[MemoryOrchestrator] Retrieved memories:', memoryText);

    return {
      shouldRetrieve: true,
      retrievedMemories: memoryText,
      query,
    };
  } catch (error) {
    console.error('[MemoryOrchestrator] Memory retrieval failed:', error);
    return {
      shouldRetrieve: false,
      retrievedMemories: '',
    };
  }
}

/**
 * 增强系统提示词，包含检索到的记忆
 */
export function enhancePromptWithMemories(
  systemPrompt: string,
  orchestrationResult: MemoryOrchestrationResult
): string {
  if (!orchestrationResult.shouldRetrieve || !orchestrationResult.retrievedMemories) {
    return systemPrompt;
  }

  const memorySection = `
【相关记忆】
以下是与用户问题相关的记忆信息：
${orchestrationResult.retrievedMemories}

请参考这些记忆信息来回答用户的问题。如果记忆中的信息与用户的问题相关，请在回答中自然地引用。
`;

  return systemPrompt + memorySection;
}
