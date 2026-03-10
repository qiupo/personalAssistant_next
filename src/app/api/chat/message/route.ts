import { NextRequest, NextResponse } from 'next/server';
import { ProviderFactory } from '@/models/providers';
import { Message } from '@/models/types';
import { contextBuilder } from '@/core/layers/ContextBuilder';
import { conversationStorage } from '@/core/layers/ConversationStorage';
import { memoryManager } from '@/core/memory/MemoryManager';
import { buildMemoryEnhancedPrompt } from '@/core/skills/MemorySkill';
import { orchestrateMemoryRetrieval, enhancePromptWithMemories } from '@/core/skills/MemorySkillOrchestrator';

// POST /api/chat/message - 发送聊天消息 (支持流式响应，集成记忆系统)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, sessionId } = body as { messages: Message[]; sessionId?: string };

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Messages are required',
        },
        { status: 400 }
      );
    }

    // 生成或使用提供的会话 ID
    const currentSessionId = sessionId || Date.now().toString();

    // 保存用户消息到数据库
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user') {
      conversationStorage.saveMessage({
        sessionId: currentSessionId,
        role: 'user',
        content: lastMessage.content,
      });
      conversationStorage.updateSession(currentSessionId);
    }

    // 获取历史对话（不包括当前消息）
    const history = messages.slice(0, -1);

    // 构建带记忆的上下文
    // 向量搜索需要 embedding 模型，如果未配置会自动降级到关键词搜索
    const { context: baseContext } = await contextBuilder.buildContext(
      lastMessage.content,
      history,
      {
        maxMemories: 20,
        maxContextTokens: 4000,
        enableVectorSearch: true, // 启用向量搜索，失败会自动降级
      }
    );

    // 主动检索相关记忆（基于用户消息）
    const memoryOrchestration = await orchestrateMemoryRetrieval(lastMessage.content);
    console.log('[API] Memory orchestration result:', {
      shouldRetrieve: memoryOrchestration.shouldRetrieve,
      hasMemories: !!memoryOrchestration.retrievedMemories,
      query: memoryOrchestration.query,
    });

    // 增强系统提示词，包含记忆检索能力和相关记忆
    let enhancedSystemPrompt = buildMemoryEnhancedPrompt(baseContext);

    // 如果检索到相关记忆，注入到系统提示词中
    if (memoryOrchestration.shouldRetrieve && memoryOrchestration.retrievedMemories) {
      enhancedSystemPrompt = enhancePromptWithMemories(
        enhancedSystemPrompt,
        memoryOrchestration
      );
      console.log('[API] Injected relevant memories into system prompt');
    }

    console.log('[API] Enhanced system prompt length:', enhancedSystemPrompt.length);

    // 构建发送给 AI 的消息
    const messagesForAI: Message[] = [
      {
        role: 'system',
        content: enhancedSystemPrompt,
      },
      ...history,
      {
        role: 'user',
        content: lastMessage.content,
      },
    ];

    console.log('[API] Total messages for AI:', messagesForAI.length);

    // 从环境变量获取当前使用的模型
    const provider = ProviderFactory.createFromEnv();

    // 创建流式响应
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let assistantResponse = '';
        let buffer = '';
        let inThinking = false;
        let streamClosed = false;

        // 安全的 enqueue 函数
        const safeEnqueue = (data: Uint8Array) => {
          if (!streamClosed) {
            try {
              controller.enqueue(data);
            } catch (error) {
              if ((error as Error).message.includes('Controller is already closed')) {
                console.log('[API] Controller closed, stopping stream');
                streamClosed = true;
              } else {
                throw error;
              }
            }
          }
        };

        try {
          console.log('[API] Starting stream from provider');
          const chatStream = provider.streamChat(messagesForAI);

          for await (const chunk of chatStream) {
            if (streamClosed) {
              console.log('[API] Stream closed, exiting loop');
              break;
            }

            console.log('[API] Received chunk:', JSON.stringify(chunk));

            if (!chunk.done && chunk.content) {
              assistantResponse += chunk.content;
              buffer += chunk.content;

              console.log('[API] Buffer size:', buffer.length, 'inThinking:', inThinking);

              // 实时处理并立即发送
              if (inThinking) {
                // 在 thinking 状态，查找结束标签
                const endTag = '</think>';
                const endIndex = buffer.indexOf(endTag);

                if (endIndex !== -1) {
                  // 找到结束标签，发送完整的 thinking 内容
                  const thinkingContent = buffer.substring(0, endIndex);
                  const data = `data: ${JSON.stringify({
                    content: '',
                    thinking: thinkingContent,
                  })}\n\n`;
                  console.log('[API] Sending thinking:', data.substring(0, 100));
                  try {
                    safeEnqueue(encoder.encode(data));
                  } catch (error) {
                    if ((error as Error).message.includes('Controller is already closed')) {
                      console.log('[API] Controller closed, stopping stream');
                      break;
                    }
                    throw error;
                  }

                  buffer = buffer.substring(endIndex + endTag.length);
                  inThinking = false;
                } else {
                  // 还没有结束标签，把整个 buffer 作为 thinking 发送
                  if (buffer) {
                    const data = `data: ${JSON.stringify({
                      content: '',
                      thinking: buffer,
                    })}\n\n`;
                    console.log('[API] Sending partial thinking:', data.substring(0, 100));
                    safeEnqueue(encoder.encode(data));
                    buffer = ''; // 发送后清空
                  }
                }
              } else {
                // 普通状态，查找开始标签
                const startTag = '<think>';
                const startIndex = buffer.indexOf(startTag);

                if (startIndex !== -1) {
                  // 找到开始标签
                  const beforeThink = buffer.substring(0, startIndex);
                  if (beforeThink) {
                    const data = `data: ${JSON.stringify({
                      content: beforeThink,
                      thinking: '',
                    })}\n\n`;
                    console.log('[API] Sending content before think:', data.substring(0, 100));
                    safeEnqueue(encoder.encode(data));
                  }

                  buffer = buffer.substring(startIndex + startTag.length);
                  inThinking = true;

                  // 立即处理剩余的内容（可能在同一个 chunk 里就有 thinking 内容）
                  if (buffer) {
                    const endTag = '</think>';
                    const endIndex = buffer.indexOf(endTag);

                    if (endIndex !== -1) {
                      const thinkingContent = buffer.substring(0, endIndex);
                      const data = `data: ${JSON.stringify({
                        content: '',
                        thinking: thinkingContent,
                      })}\n\n`;
                      console.log('[API] Sending thinking in same chunk:', data.substring(0, 100));
                      safeEnqueue(encoder.encode(data));

                      buffer = buffer.substring(endIndex + endTag.length);
                      inThinking = false;
                    }
                  }
                } else {
                  // 没有 think 标签，直接发送
                  const data = `data: ${JSON.stringify({
                    content: buffer,
                    thinking: '',
                  })}\n\n`;
                  console.log('[API] Sending content:', data.substring(0, 100));
                  safeEnqueue(encoder.encode(data));
                  buffer = '';
                }
              }
            } else {
              // 流结束，处理剩余内容
              console.log('[API] Stream ending, buffer size:', buffer.length);
              if (buffer) {
                const data = `data: ${JSON.stringify({
                  content: buffer,
                  thinking: '',
                })}\n\n`;
                safeEnqueue(encoder.encode(data));
                buffer = '';
              }

              console.log('[API] Sending [DONE]');
              safeEnqueue(encoder.encode('data: [DONE]\n\n'));
            }
          }

          // 保存助手响应到数据库
          if (assistantResponse) {
            conversationStorage.saveMessage({
              sessionId: currentSessionId,
              role: 'assistant',
              content: assistantResponse,
            });

            // 尝试从对话中提取新记忆（异步进行，不阻塞响应）
            extractMemoriesAsync(currentSessionId);
          }

          controller.close();
        } catch (error) {
          console.error('Stream error:', error);
          controller.error(error);
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Session-Id': currentSessionId,
      },
    });
  } catch (error) {
    console.error('Error in chat API:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process chat message',
      },
      { status: 500 }
    );
  }
}

/**
 * 异步提取记忆（不阻塞主流程）
 */
async function extractMemoriesAsync(sessionId: string): Promise<void> {
  try {
    // 获取最近的对话
    const recentMessages = conversationStorage.getRecentConversations(sessionId, 5);

    if (recentMessages.length >= 2) {
      // 提取记忆
      await memoryManager.extractFromConversation(
        {
          sessionId,
          messages: recentMessages,
        },
        {
          autoSave: true,
          maxMemories: 3,
        }
      );

      // 标记为已提取
      conversationStorage.markAsExtracted(sessionId);
    }
  } catch (error) {
    console.error('Memory extraction error:', error);
    // 不影响主流程，静默失败
  }
}
