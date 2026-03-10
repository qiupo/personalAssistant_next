// AI 模型类型定义

export type ModelProvider = 'claude' | 'openai' | 'local';

export interface ModelConfig {
  provider: ModelProvider;
  model: string;
  apiKey?: string;
  baseURL?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

export interface ChatOptions {
  stream?: boolean;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

export interface ChatResponse {
  content: string;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface ChatChunk {
  content: string;
  thinking?: string;
  done: boolean;
}

// 可用模型配置
export const AVAILABLE_MODELS: Record<ModelProvider, { models: string[]; defaultModel: string }> = {
  claude: {
    models: [
      'claude-3-5-sonnet-20241022',
      'claude-3-5-haiku-20241022',
      'claude-3-opus-20240229',
    ],
    defaultModel: 'claude-3-5-sonnet-20241022',
  },
  openai: {
    models: [
      'gpt-4o',
      'gpt-4o-mini',
      'gpt-4-turbo',
      'gpt-3.5-turbo',
      'glm-4-plus',
      'glm-4-0520',
      'glm-4-air',
      'glm-4-flash',
      'glm-4',
    ],
    defaultModel: 'glm-4-plus',
  },
  local: {
    models: [
      'llama3.2',
      'mistral',
      'codellama',
    ],
    defaultModel: 'llama3.2',
  },
};
