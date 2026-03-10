import Anthropic from '@anthropic-ai/sdk';
import { BaseProvider } from './BaseProvider';
import { Message, ChatOptions, ChatResponse, ChatChunk, ModelConfig } from '../types';

export class ClaudeProvider extends BaseProvider {
  private client: Anthropic;

  constructor(config: ModelConfig) {
    super(config);
    if (!config.apiKey) {
      throw new Error('Anthropic API key is required');
    }
    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    });
  }

  validateConfig(config: ModelConfig): boolean {
    return !!(config.apiKey && config.model);
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    try {
      // 构建系统消息
      const systemMessage = messages.find(m => m.role === 'system');
      const chatMessages = messages.filter(m => m.role !== 'system');

      const response = await this.client.messages.create({
        model: this.config.model,
        system: systemMessage?.content,
        messages: chatMessages.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7,
      });

      return {
        content: response.content[0].type === 'text' ? response.content[0].text : '',
        model: response.model,
        usage: {
          promptTokens: response.usage.input_tokens,
          completionTokens: response.usage.output_tokens,
          totalTokens: response.usage.input_tokens + response.usage.output_tokens,
        },
      };
    } catch (error) {
      console.error('Claude API error:', error);
      throw error;
    }
  }

  async *streamChat(messages: Message[], options?: ChatOptions): AsyncIterable<ChatChunk> {
    try {
      const systemMessage = messages.find(m => m.role === 'system');
      const chatMessages = messages.filter(m => m.role !== 'system');

      const stream = await this.client.messages.create({
        model: this.config.model,
        system: systemMessage?.content,
        messages: chatMessages.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7,
        stream: true,
      });

      for await (const event of stream) {
        // 处理文本增量 - 正式输出内容
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          const text = event.delta.text;
          if (text) {
            yield {
              content: text,
              done: false,
            };
          }
        }
        // 处理思考增量 - Claude 的扩展思考功能
        else if (event.type === 'content_block_delta' && event.delta.type === 'thinking_delta') {
          const thinking = event.delta.thinking;
          if (thinking) {
            yield {
              content: '',
              thinking: thinking,
              done: false,
            };
          }
        }
        // 消息结束
        else if (event.type === 'message_stop') {
          yield {
            content: '',
            done: true,
          };
        }
      }
    } catch (error) {
      console.error('Claude stream error:', error);
      throw error;
    }
  }

  getProviderName(): string {
    return 'claude';
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }],
      });
      return !!response;
    } catch (error) {
      console.error('Claude connection test failed:', error);
      return false;
    }
  }
}
