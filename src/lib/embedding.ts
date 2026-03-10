import OpenAI from 'openai';

/**
 * 文本嵌入服务
 * 使用 OpenAI SDK 生成文本向量
 */

export class EmbeddingService {
  private client: OpenAI;
  private model: string;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    const baseURL = process.env.OPENAI_API_BASE_URL;
    const model = process.env.EMBEDDING_MODEL || 'text-embedding-3-small';

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is required for embedding service');
    }

    // 创建 OpenAI 客户端，支持自定义 baseURL（兼容智谱AI等）
    this.client = new OpenAI({
      apiKey: apiKey,
      baseURL: baseURL, // 如果不设置，默认使用 OpenAI 的 API
    });

    this.model = model;

    console.log('[EmbeddingService] Initialized with OpenAI SDK:', {
      baseURL: baseURL || 'default (OpenAI)',
      model: this.model,
      hasApiKey: !!apiKey,
    });
  }

  /**
   * 生成文本嵌入（使用 OpenAI SDK）
   */
  async embedText(text: string): Promise<number[]> {
    try {
      console.log('[EmbeddingService] Requesting embedding for text:', text.substring(0, 50));
      console.log('[EmbeddingService] Model:', this.model);

      // 使用 OpenAI SDK 生成 embedding（完全按照官方文档）
      const embedding = await this.client.embeddings.create({
        model: this.model,
        input: text,
        encoding_format: 'float',
      });

      console.log('[EmbeddingService] Embedding generated successfully');
      console.log('[EmbeddingService] Response structure:', {
        hasData: !!embedding.data,
        dataLength: embedding.data.length,
        model: embedding.model,
        usage: embedding.usage,
      });

      // OpenAI SDK 返回的标准格式
      if (embedding.data && embedding.data.length > 0) {
        const vector = embedding.data[0].embedding;
        console.log('[EmbeddingService] Embedding dimensions:', vector.length);
        console.log('[EmbeddingService] Sample values (first 5):', vector.slice(0, 5));
        return vector;
      }

      throw new Error('No embedding data in response');
    } catch (error: any) {
      console.error('[EmbeddingService] Failed to generate embedding:', error);
      console.error('[EmbeddingService] Error details:', {
        message: error.message,
        status: error.status,
        code: error.code,
        type: error.type,
      });

      // 提供更详细的错误信息
      if (error.status === 401) {
        throw new Error('Embedding API 认证失败：请检查 OPENAI_API_KEY 是否正确');
      } else if (error.status === 404) {
        throw new Error(`Embedding 模型不存在：${this.model}。请检查 EMBEDDING_MODEL 配置`);
      } else if (error.message?.includes('No models loaded')) {
        throw new Error('Embedding 模型未加载：请在 API 服务器上加载 embedding 模型。例如：lms load qwen3-embedding-0.6b-mxl');
      } else if (error.code === 'model_not_found') {
        throw new Error(`模型 ${this.model} 不存在或未加载。请检查 EMBEDDING_MODEL 配置`);
      }

      throw error;
    }
  }

  /**
   * 批量生成文本嵌入（使用 OpenAI SDK）
   */
  async embedTexts(texts: string[]): Promise<number[][]> {
    try {
      console.log('[EmbeddingService] Requesting embeddings for', texts.length, 'texts');

      // 使用 OpenAI SDK 批量生成 embedding
      const embedding = await this.client.embeddings.create({
        model: this.model,
        input: texts,
        encoding_format: 'float',
      });

      console.log('[EmbeddingService] Batch embeddings generated successfully');
      console.log('[EmbeddingService] Usage:', embedding.usage);

      // OpenAI SDK 返回的标准格式
      if (embedding.data && embedding.data.length > 0) {
        // 按 index 排序确保顺序正确
        const sorted = embedding.data.sort((a, b) => a.index - b.index);
        const embeddings = sorted.map(item => item.embedding);

        console.log('[EmbeddingService] Generated', embeddings.length, 'embeddings');
        console.log('[EmbeddingService] First embedding dimensions:', embeddings[0].length);

        return embeddings;
      }

      throw new Error('No embedding data in batch response');
    } catch (error: any) {
      console.error('[EmbeddingService] Failed to generate embeddings:', error);
      console.error('[EmbeddingService] Error details:', {
        message: error.message,
        status: error.status,
        code: error.code,
      });

      if (error.status === 401) {
        throw new Error('Embedding API 认证失败：请检查 OPENAI_API_KEY 是否正确');
      } else if (error.status === 404 || error.code === 'model_not_found') {
        throw new Error(`Embedding 模型不存在：${this.model}`);
      } else if (error.message?.includes('No models loaded')) {
        throw new Error('Embedding 模型未加载：请在 API 服务器上加载 embedding 模型');
      }

      throw error;
    }
  }

  /**
   * 测试 embedding API 连接
   */
  async test(): Promise<{
    success: boolean;
    model: string;
    dimensions?: number;
    error?: string;
  }> {
    try {
      const result = await this.client.embeddings.create({
        model: this.model,
        input: 'test',
        encoding_format: 'float',
      });

      return {
        success: true,
        model: this.model,
        dimensions: result.data[0].embedding.length,
      };
    } catch (error: any) {
      return {
        success: false,
        model: this.model,
        error: error.message,
      };
    }
  }
}

// 单例
let embeddingService: EmbeddingService | null = null;

export function getEmbeddingService(): EmbeddingService {
  if (!embeddingService) {
    embeddingService = new EmbeddingService();
  }
  return embeddingService;
}
