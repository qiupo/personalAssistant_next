import { BaseProvider } from './BaseProvider';
import { ClaudeProvider } from './ClaudeProvider';
import { OpenAIProvider } from './OpenAIProvider';
import { ModelConfig, ModelProvider, AVAILABLE_MODELS } from '../types';

// Provider 工厂类
export class ProviderFactory {
  // 创建 Provider 实例
  static createProvider(type: ModelProvider, config: ModelConfig): BaseProvider {
    switch (type) {
      case 'claude':
        return new ClaudeProvider(config);
      case 'openai':
        return new OpenAIProvider(config);
      case 'local':
        throw new Error('Local provider not yet implemented');
      default:
        throw new Error(`Unsupported provider: ${type}`);
    }
  }

  // 从环境变量创建 Provider
  static createFromEnv(): BaseProvider {
    const provider = (process.env.DEFAULT_MODEL_PROVIDER || 'claude') as ModelProvider;
    const model = process.env.DEFAULT_MODEL_NAME || AVAILABLE_MODELS[provider].defaultModel;

    let apiKey: string | undefined;
    let baseURL: string | undefined;

    switch (provider) {
      case 'claude':
        apiKey = process.env.ANTHROPIC_API_KEY;
        baseURL = process.env.ANTHROPIC_API_BASE_URL;
        break;
      case 'openai':
        apiKey = process.env.OPENAI_API_KEY;
        baseURL = process.env.OPENAI_API_BASE_URL;
        break;
    }

    const config: ModelConfig = {
      provider,
      model,
      apiKey,
      baseURL,
    };

    console.log('[ProviderFactory] Creating provider from env:', {
      provider,
      model,
      hasApiKey: !!apiKey,
      baseURL: baseURL || 'default',
    });

    return this.createProvider(provider, config);
  }

  // 获取可用的模型列表
  static getAvailableModels(): Record<ModelProvider, { models: string[]; defaultModel: string }> {
    return AVAILABLE_MODELS;
  }

  // 验证 Provider 配置
  static validateConfig(type: ModelProvider, config: ModelConfig): boolean {
    try {
      const provider = this.createProvider(type, config);
      return provider.validateConfig(config);
    } catch (error) {
      return false;
    }
  }
}
