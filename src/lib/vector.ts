import { ChromaClient, OpenAIEmbeddingFunction } from 'chromadb';
import fs from 'fs';
import path from 'path';

// 向量数据库客户端 (单例模式)
let vectorClient: ChromaClient | null = null;
let embeddingFunction: OpenAIEmbeddingFunction | null = null;

// 初始化向量数据库
export async function initVectorStore() {
  const vectorPath = process.env.VECTOR_DB_PATH || path.join(process.cwd(), 'data', 'vectors');

  // 确保目录存在
  if (!fs.existsSync(vectorPath)) {
    fs.mkdirSync(vectorPath, { recursive: true });
  }

  // 创建 Chroma 客户端
  vectorClient = new ChromaClient({
    path: vectorPath,
  });

  // 创建嵌入函数
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    // 获取 embedding 专用配置，如果没有则使用默认模型配置
    const embeddingModel = process.env.EMBEDDING_MODEL;
    const baseURL = process.env.OPENAI_API_BASE_URL;

    const embeddingConfig: any = {
      openai_api_key: apiKey,
      openai_model: embeddingModel || 'text-embedding-3-small',
    };

    // 如果配置了 baseURL，添加到配置中
    if (baseURL) {
      embeddingConfig.openai_api_base = baseURL;
    }

    console.log('[Vector Store] Initializing embedding function with:', {
      model: embeddingConfig.openai_model,
      baseURL: baseURL || 'default OpenAI endpoint',
    });

    embeddingFunction = new OpenAIEmbeddingFunction(embeddingConfig);
  }

  return vectorClient;
}

// 获取向量数据库客户端
export async function getVectorClient(): Promise<ChromaClient> {
  if (!vectorClient) {
    await initVectorStore();
  }
  return vectorClient as ChromaClient;
}

// 获取嵌入函数
export function getEmbeddingFunction(): OpenAIEmbeddingFunction | null {
  return embeddingFunction;
}

// 创建或获取集合
export async function getCollection(name: string) {
  const client = await getVectorClient();

  try {
    // 尝试获取已存在的集合
    return await client.getCollection({ name });
  } catch (error) {
    // 集合不存在,创建新集合
    return await client.createCollection({
      name,
      metadata: { 'hnsw:space': 'cosine' },
    });
  }
}

// 添加文档到集合
export async function addDocuments(
  collectionName: string,
  documents: string[],
  metadatas: Record<string, any>[],
  ids?: string[]
) {
  const collection = await getCollection(collectionName);

  // 生成 ID (如果未提供)
  const documentIds = ids || documents.map((_, i) => `doc_${Date.now()}_${i}`);

  if (embeddingFunction) {
    try {
      await collection.add({
        ids: documentIds,
        documents,
        metadatas,
      });
    } catch (error) {
      console.warn('Failed to add documents to vector store:', error);
      throw error;
    }
  } else {
    console.warn('Embedding function not initialized, skipping vector storage');
    throw new Error('Embedding function not initialized');
  }
}

// 查询相似文档
export async function queryDocuments(
  collectionName: string,
  queryTexts: string[],
  nResults: number = 5
) {
  const collection = await getCollection(collectionName);

  if (embeddingFunction) {
    const results = await collection.query({
      queryTexts,
      nResults,
    });

    return results;
  } else {
    throw new Error('Embedding function not initialized');
  }
}

// 删除集合
export async function deleteCollection(collectionName: string) {
  const client = await getVectorClient();
  await client.deleteCollection({ name: collectionName });
}
