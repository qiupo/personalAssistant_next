import { getSimpleVectorStore } from '@/lib/simpleVector';
import { getEmbeddingService } from '@/lib/embedding';

export class VectorStore {
  private collectionName = 'user_memories';

  /**
   * 添加记忆到向量数据库
   */
  async addMemory(memoryId: number, content: string, metadata?: Record<string, any>): Promise<string> {
    try {
      console.log('[VectorStore] Adding memory to vector store:', { memoryId, content: content.substring(0, 50) });

      // 生成 embedding
      const embeddingService = getEmbeddingService();
      const vector = await embeddingService.embedText(content);

      // 添加到向量存储
      const vectorStore = getSimpleVectorStore();
      const embeddingId = `memory_${memoryId}`;

      vectorStore.addDocuments(this.collectionName, [
        {
          id: embeddingId,
          vector,
          metadata: {
            memory_id: memoryId,
            content,
            ...metadata,
          },
        },
      ]);

      console.log('[VectorStore] Memory added successfully:', { memoryId, embeddingId });
      return embeddingId;
    } catch (error) {
      console.error('[VectorStore] Failed to add memory:', error);
      // 不抛出错误，让系统可以继续运行
      // 记忆会保存到 SQLite，只是没有向量索引
      console.warn('[VectorStore] Memory will be saved to SQLite without vector index');
      throw error; // 仍然抛出错误，让调用者知道失败了
    }
  }

  /**
   * 批量添加记忆
   */
  async addMemories(memories: Array<{ id: number; content: string; metadata?: Record<string, any> }>): Promise<string[]> {
    try {
      console.log('[VectorStore] Adding memories in batch:', memories.length);

      const embeddingService = getEmbeddingService();
      const texts = memories.map(m => m.content);
      const vectors = await embeddingService.embedTexts(texts);

      const documents = memories.map((m, i) => ({
        id: `memory_${m.id}`,
        vector: vectors[i],
        metadata: {
          memory_id: m.id,
          content: m.content,
          ...m.metadata,
        },
      }));

      const vectorStore = getSimpleVectorStore();
      vectorStore.addDocuments(this.collectionName, documents);

      console.log('[VectorStore] Batch add successful:', documents.length);
      return documents.map(d => d.id);
    } catch (error) {
      console.error('[VectorStore] Failed to add memories in batch:', error);
      throw error;
    }
  }

  /**
   * 向量检索相似记忆
   */
  async searchSimilarMemories(
    query: string,
    options?: {
      nResults?: number;
      minScore?: number;
      filter?: Record<string, any>;
    }
  ): Promise<Array<{ memoryId: number; score: number; content?: string }>> {
    const nResults = options?.nResults || 5;
    const minScore = options?.minScore || 0.3;

    try {
      console.log('[VectorStore] Searching similar memories:', { query, nResults, minScore });

      // 生成查询向量
      const embeddingService = getEmbeddingService();
      const queryVector = await embeddingService.embedText(query);

      // 搜索相似文档
      const vectorStore = getSimpleVectorStore();
      const results = vectorStore.search(this.collectionName, queryVector, nResults, minScore);

      console.log('[VectorStore] Search results:', results.length);

      // 转换结果格式
      const memories = results.map(r => ({
        memoryId: r.metadata.memory_id as number,
        score: r.score,
        content: r.metadata.content as string,
      }));

      // 元数据过滤
      if (options?.filter) {
        return memories.filter(m => {
          // 这里需要从 metadata 中获取实际信息
          // 简化处理，直接返回所有结果
          return true;
        });
      }

      return memories;
    } catch (error) {
      console.error('[VectorStore] Search failed:', error);
      return [];
    }
  }

  /**
   * 删除记忆的向量
   */
  async deleteMemory(memoryId: number): Promise<void> {
    try {
      console.log('[VectorStore] Deleting memory vector:', memoryId);

      const vectorStore = getSimpleVectorStore();
      vectorStore.deleteDocuments(this.collectionName, [`memory_${memoryId}`]);

      console.log('[VectorStore] Memory deleted successfully:', memoryId);
    } catch (error) {
      console.error('[VectorStore] Failed to delete memory:', error);
      throw error;
    }
  }

  /**
   * 更新记忆向量
   */
  async updateMemory(memoryId: number, content: string, metadata?: Record<string, any>): Promise<void> {
    try {
      console.log('[VectorStore] Updating memory vector:', { memoryId, content: content.substring(0, 50) });

      await this.deleteMemory(memoryId);
      await this.addMemory(memoryId, content, metadata);

      console.log('[VectorStore] Memory updated successfully:', memoryId);
    } catch (error) {
      console.error('[VectorStore] Failed to update memory:', error);
      throw error;
    }
  }

  /**
   * 清空向量数据库
   */
  async clear(): Promise<void> {
    try {
      console.log('[VectorStore] Clearing all vectors');

      const vectorStore = getSimpleVectorStore();
      vectorStore.clearCollection(this.collectionName);

      console.log('[VectorStore] All vectors cleared');
    } catch (error) {
      console.error('[VectorStore] Failed to clear vectors:', error);
      throw error;
    }
  }
}
