import OpenAI from 'openai';
import { BaseProvider } from './BaseProvider';
import { Message, ChatOptions, ChatResponse, ChatChunk, ModelConfig } from '../types';

export class OpenAIProvider extends BaseProvider {
  private client: OpenAI;

  constructor(config: ModelConfig) {
    super(config);
    if (!config.apiKey) {
      throw new Error('OpenAI API key is required');
    }

    console.log('[OpenAIProvider] Initializing with:', {
      apiKey: config.apiKey ? `${config.apiKey.slice(0, 10)}...` : 'none',
      baseURL: config.baseURL || 'using default',
      model: config.model,
    });

    let baseURL = config.baseURL;
    if (baseURL && !baseURL.endsWith('/v1') && !baseURL.includes('/v1/')) {
      baseURL = baseURL.endsWith('/') ? `${baseURL}v1` : `${baseURL}/v1`;
    }

    console.log('[OpenAIProvider] Final baseURL:', baseURL || 'default OpenAI');

    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: baseURL || undefined,
      dangerouslyAllowBrowser: true,
    });
  }

  validateConfig(config: ModelConfig): boolean {
    return !!(config.apiKey && config.model);
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: messages.map(m => ({
          role: m.role as 'system' | 'user' | 'assistant',
          content: m.content,
        })),
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7,
      });

      return {
        content: response.choices[0].message.content || '',
        model: response.model,
        usage: {
          promptTokens: response.usage?.prompt_tokens || 0,
          completionTokens: response.usage?.completion_tokens || 0,
          totalTokens: response.usage?.total_tokens || 0,
        },
      };
    } catch (error) {
      console.error('OpenAI API error:', error);
      throw error;
    }
  }

  async *streamChat(messages: Message[], options?: ChatOptions): AsyncIterable<ChatChunk> {
    try {
      console.log('[OpenAIProvider] Starting stream chat');

      const stream = await this.client.chat.completions.create({
        model: this.config.model,
        messages: messages.map(m => ({
          role: m.role as 'system' | 'user' | 'assistant',
          content: m.content,
        })),
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7,
        stream: true,
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        const content = delta?.content || '';
        const finishReason = chunk.choices[0]?.finish_reason;

        if (content) {
          // 直接转发原始内容，不做任何处理
          yield {
            content: content,
            done: false,
          };
        }

        if (finishReason) {
          console.log('[OpenAIProvider] Stream finish reason:', finishReason);
          yield {
            content: '',
            done: true,
          };
        }
      }
    } catch (error) {
      console.error('OpenAI stream error:', error);
      throw error;
    }
  }

  getProviderName(): string {
    return 'openai';
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }],
      });
      return !!response.choices[0];
    } catch (error) {
      console.error('[OpenAIProvider] Connection test failed:', error);
      return false;
    }
  }
}
