import fs from 'fs';
import path from 'path';

/**
 * 简单的本地向量存储
 * 使用余弦相似度进行向量检索
 */

interface VectorDocument {
  id: string;
  vector: number[];
  metadata: Record<string, any>;
}

class SimpleVectorStore {
  private collections: Map<string, VectorDocument[]> = new Map();
  private dataPath: string;

  constructor(dataPath: string) {
    this.dataPath = dataPath;
    this.loadFromDisk();
  }

  /**
   * 从磁盘加载数据
   */
  private loadFromDisk() {
    try {
      if (fs.existsSync(this.dataPath)) {
        const files = fs.readdirSync(this.dataPath);
        for (const file of files) {
          if (file.endsWith('.json')) {
            const collectionName = file.replace('.json', '');
            const filePath = path.join(this.dataPath, file);
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            this.collections.set(collectionName, data);
            console.log(`[SimpleVectorStore] Loaded collection: ${collectionName}, documents: ${data.length}`);
          }
        }
      }
    } catch (error) {
      console.error('[SimpleVectorStore] Failed to load from disk:', error);
    }
  }

  /**
   * 保存到磁盘
   */
  private saveToDisk(collectionName: string) {
    try {
      if (!fs.existsSync(this.dataPath)) {
        fs.mkdirSync(this.dataPath, { recursive: true });
      }

      const documents = this.collections.get(collectionName);
      if (documents) {
        const filePath = path.join(this.dataPath, `${collectionName}.json`);
        fs.writeFileSync(filePath, JSON.stringify(documents, null, 2));
        console.log(`[SimpleVectorStore] Saved collection: ${collectionName}, documents: ${documents.length}`);
      }
    } catch (error) {
      console.error('[SimpleVectorStore] Failed to save to disk:', error);
    }
  }

  /**
   * 创建或获取集合
   */
  getOrCreateCollection(name: string): VectorDocument[] {
    if (!this.collections.has(name)) {
      this.collections.set(name, []);
      console.log(`[SimpleVectorStore] Created collection: ${name}`);
    }
    return this.collections.get(name)!;
  }

  /**
   * 添加文档到集合
   */
  addDocuments(name: string, documents: Array<{
    id: string;
    vector: number[];
    metadata: Record<string, any>;
  }>) {
    const collection = this.getOrCreateCollection(name);

    for (const doc of documents) {
      // 检查是否已存在
      const existingIndex = collection.findIndex(d => d.id === doc.id);
      if (existingIndex >= 0) {
        collection[existingIndex] = doc;
      } else {
        collection.push(doc);
      }
    }

    this.saveToDisk(name);
    console.log(`[SimpleVectorStore] Added ${documents.length} documents to collection: ${name}`);
  }

  /**
   * 删除文档
   */
  deleteDocuments(name: string, ids: string[]) {
    const collection = this.collections.get(name);
    if (!collection) return;

    const initialLength = collection.length;
    const filtered = collection.filter(doc => !ids.includes(doc.id));

    if (filtered.length < initialLength) {
      this.collections.set(name, filtered);
      this.saveToDisk(name);
      console.log(`[SimpleVectorStore] Deleted ${initialLength - filtered.length} documents from collection: ${name}`);
    }
  }

  /**
   * 搜索相似文档
   */
  search(name: string, queryVector: number[], nResults: number = 5, minScore: number = 0.3) {
    const collection = this.collections.get(name);
    if (!collection || collection.length === 0) {
      return [];
    }

    // 计算相似度
    const results = collection
      .map(doc => ({
        id: doc.id,
        score: this.cosineSimilarity(queryVector, doc.vector),
        metadata: doc.metadata,
      }))
      .filter(result => result.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, nResults);

    console.log(`[SimpleVectorStore] Search in collection: ${name}, found: ${results.length} results`);
    return results;
  }

  /**
   * 计算余弦相似度
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * 清空集合
   */
  clearCollection(name: string) {
    this.collections.delete(name);
    const filePath = path.join(this.dataPath, `${name}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`[SimpleVectorStore] Cleared collection: ${name}`);
    }
  }

  /**
   * 获取集合大小
   */
  getCollectionSize(name: string): number {
    const collection = this.collections.get(name);
    return collection ? collection.length : 0;
  }
}

// 单例
let simpleVectorStore: SimpleVectorStore | null = null;

export function getSimpleVectorStore(): SimpleVectorStore {
  if (!simpleVectorStore) {
    const vectorPath = process.env.VECTOR_DB_PATH || path.join(process.cwd(), 'data', 'vectors');
    simpleVectorStore = new SimpleVectorStore(vectorPath);
    console.log('[SimpleVectorStore] Initialized with path:', vectorPath);
  }
  return simpleVectorStore;
}

export { SimpleVectorStore };
