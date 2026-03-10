import { Message, ChatOptions, ChatResponse, ChatChunk } from '../types';

// AI Provider 基类
export abstract class BaseProvider {
  protected config: any;

  constructor(config: any) {
    this.config = config;
  }

  // 验证配置
  abstract validateConfig(config: any): boolean;

  // 聊天接口 (非流式)
  abstract chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse>;

  // 聊天接口 (流式)
  abstract streamChat(messages: Message[], options?: ChatOptions): AsyncIterable<ChatChunk>;

  // 获取模型名称
  getModelName(): string {
    return this.config.model || 'unknown';
  }

  // 获取 Provider 名称
  abstract getProviderName(): string;

  // 测试连接
  abstract testConnection(): Promise<boolean>;
}
