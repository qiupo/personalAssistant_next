import { MemoryStorage } from './MemoryStorage';
import { VectorStore } from './VectorStore';
import { MemoryScorer } from './MemoryScorer';
import { Memory, MemorySearchResult, MemoryRetrievalOptions } from './types';

export class MemoryRetriever {
  private storage: MemoryStorage;
  private vectorStore: VectorStore;
  private scorer: MemoryScorer;

  constructor() {
    this.storage = new MemoryStorage();
    this.vectorStore = new VectorStore();
    this.scorer = new MemoryScorer();
  }

  /**
   * 混合检索记忆（向量 + 关键词）
   */
  async retrieveMemories(
    query: string,
    options?: MemoryRetrievalOptions
  ): Promise<MemorySearchResult[]> {
    const limit = options?.limit || 10;
    const minImportance = options?.minImportance || 0;
    const minScore = options?.minScore || 0.3;

    console.log('[MemoryRetriever] Retrieving memories for query:', query);
    console.log('[MemoryRetriever] Options:', { limit, minImportance, minScore, options });

    const results: MemorySearchResult[] = [];

    // 向量检索
    if (options?.includeVectors !== false) {
      try {
        console.log('[MemoryRetriever] Starting vector search...');
        const vectorResults = await this.vectorStore.searchSimilarMemories(query, {
          nResults: limit * 2,
          minScore: minScore,
        });

        console.log('[MemoryRetriever] Vector search results:', vectorResults.length);

        for (const vResult of vectorResults) {
          const memory = this.storage.getMemoryById(vResult.memoryId);
          if (memory && memory.importance >= minImportance) {
            console.log('[MemoryRetriever] Found vector match:', {
              id: memory.id,
              type: memory.type,
              content: memory.content.substring(0, 50),
              score: vResult.score,
            });
            results.push({
              memory,
              score: vResult.score,
              matchType: 'vector',
            });
          }
        }
      } catch (error) {
        console.error('[MemoryRetriever] Vector search failed:', error);
      }
    }

    // 关键词检索
    if (options?.includeKeywords !== false) {
      try {
        console.log('[MemoryRetriever] Starting keyword search...');
        const keywordResults = this.storage.searchMemories(query, {
          limit: limit * 2,
        });

        console.log('[MemoryRetriever] Keyword search results:', keywordResults.length);

        for (const memory of keywordResults) {
          if (memory.importance < minImportance) continue;

          // 检查是否已经在向量结果中
          const existingIndex = results.findIndex(r => r.memory.id === memory.id);

          if (existingIndex >= 0) {
            // 更新为混合匹配
            results[existingIndex].matchType = 'hybrid';
            results[existingIndex].score = Math.min(1.0, results[existingIndex].score * 1.2);
          } else {
            // 计算关键词匹配分数
            const keywordScore = this.calculateKeywordScore(query, memory.content);
            if (keywordScore >= minScore) {
              console.log('[MemoryRetriever] Found keyword match:', {
                id: memory.id,
                type: memory.type,
                content: memory.content.substring(0, 50),
                score: keywordScore,
              });
              results.push({
                memory,
                score: keywordScore,
                matchType: 'keyword',
              });
            }
          }
        }
      } catch (error) {
        console.error('[MemoryRetriever] Keyword search failed:', error);
      }
    }

    // 过滤类型
    let filtered = results;
    if (options?.types && options.types.length > 0) {
      filtered = results.filter(r => options.types!.includes(r.memory.type));
    }

    // 排序
    const sorted = this.scorer.sortSearchResults(filtered);

    console.log('[MemoryRetriever] Final sorted results:', sorted.length);

    // 更新访问计数
    for (const result of sorted.slice(0, limit)) {
      this.storage.incrementAccessCount(result.memory.id);
    }

    // 返回前N个结果
    return sorted.slice(0, limit);
  }

  /**
   * 计算关键词匹配分数
   */
  private calculateKeywordScore(query: string, content: string): number {
    const queryLower = query.toLowerCase();
    const contentLower = content.toLowerCase();

    // 精确匹配
    if (contentLower.includes(queryLower)) {
      return 0.9;
    }

    // 分词匹配
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 1);
    const contentWords = contentLower.split(/\s+/);

    let matchCount = 0;
    for (const qWord of queryWords) {
      if (contentWords.some(cWord => cWord.includes(qWord) || qWord.includes(cWord))) {
        matchCount++;
      }
    }

    if (queryWords.length > 0) {
      return (matchCount / queryWords.length) * 0.7;
    }

    return 0;
  }

  /**
   * 获取相关记忆上下文
   */
  async getRelevantContext(query: string, maxTokens: number = 1000): Promise<string> {
    const results = await this.retrieveMemories(query, {
      limit: 20,
      includeVectors: true,
      includeKeywords: true,
    });

    if (results.length === 0) {
      return '';
    }

    // 构建上下文文本
    const contextParts: string[] = [];

    let currentTokens = 0;
    for (const result of results) {
      const memoryText = `[${result.memory.type}] ${result.memory.content}`;

      // 粗略估算 token 数（中文约 1.5 字符 = 1 token）
      const estimatedTokens = Math.ceil(memoryText.length / 1.5);

      if (currentTokens + estimatedTokens > maxTokens) {
        break;
      }

      contextParts.push(memoryText);
      currentTokens += estimatedTokens;
    }

    return contextParts.join('\n');
  }

  /**
   * 获取最近的记忆
   */
  getRecentMemories(options?: { limit?: number; type?: string }): Memory[] {
    const memories = this.storage.getAllMemories({
      type: options?.type as any,
      limit: options?.limit || 10,
    });

    return this.scorer.sortMemoriesByPriority(memories);
  }

  /**
   * 获取重要记忆
   */
  getImportantMemories(options?: { limit?: number; minImportance?: number }): Memory[] {
    const minImportance = options?.minImportance || 7;
    const limit = options?.limit || 10;

    const memories = this.storage.getAllMemories({
      minImportance,
      limit,
    });

    return this.scorer.sortMemoriesByPriority(memories);
  }
}
