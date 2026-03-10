import { Memory, MemorySearchResult } from './types';

export class MemoryScorer {
  /**
   * 计算记忆的访问优先级分数
   */
  calculateAccessPriority(memory: Memory): number {
    const factors = {
      importance: memory.importance * 0.4, // 重要性权重 40%
      confidence: memory.confidence * 0.2, // 置信度权重 20%
      recency: this.calculateRecencyScore(memory.updatedAt) * 0.25, // 时间衰减 25%
      frequency: this.calculateFrequencyScore(memory.accessCount) * 0.15, // 访问频率 15%
    };

    return Object.values(factors).reduce((sum, value) => sum + value, 0);
  }

  /**
   * 计算时间分数（越新越高）
   */
  private calculateRecencyScore(updatedAt: Date): number {
    const now = new Date();
    const daysSinceUpdate = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);

    // 7天内满分，之后按指数衰减
    if (daysSinceUpdate <= 7) {
      return 10;
    }

    // 30天后降至最低分1
    const decayedScore = Math.max(1, 10 - (daysSinceUpdate - 7) / 3);
    return decayedScore;
  }

  /**
   * 计算频率分数（访问次数越多越高）
   */
  private calculateFrequencyScore(accessCount: number): number {
    // 对数增长，避免无限增长
    return Math.min(10, Math.log10(accessCount + 1) * 5);
  }

  /**
   * 计算搜索结果的相关性分数
   */
  calculateSearchScore(result: MemorySearchResult): number {
    const baseScore = result.score;

    // 根据匹配类型调整分数
    const typeMultiplier = {
      vector: 1.0,
      keyword: 0.8,
      hybrid: 1.2,
    };

    const adjustedScore = baseScore * typeMultiplier[result.matchType];

    // 结合记忆的访问优先级
    const priorityScore = this.calculateAccessPriority(result.memory);
    const combinedScore = (adjustedScore * 0.7) + (priorityScore / 10 * 0.3);

    return Math.min(1.0, combinedScore);
  }

  /**
   * 对记忆列表排序
   */
  sortMemoriesByPriority(memories: Memory[]): Memory[] {
    return [...memories].sort((a, b) => {
      const scoreA = this.calculateAccessPriority(a);
      const scoreB = this.calculateAccessPriority(b);
      return scoreB - scoreA;
    });
  }

  /**
   * 对搜索结果排序
   */
  sortSearchResults(results: MemorySearchResult[]): MemorySearchResult[] {
    return [...results].sort((a, b) => {
      const scoreA = this.calculateSearchScore(a);
      const scoreB = this.calculateSearchScore(b);
      return scoreB - scoreA;
    });
  }

  /**
   * 过滤低质量记忆
   */
  filterLowQualityMemories(memories: Memory[], options?: {
    minImportance?: number;
    minConfidence?: number;
    maxAge?: number; // 最大天数
  }): Memory[] {
    return memories.filter(memory => {
      // 重要性过滤
      if (options?.minImportance && memory.importance < options.minImportance) {
        return false;
      }

      // 置信度过滤
      if (options?.minConfidence && memory.confidence < options.minConfidence) {
        return false;
      }

      // 时间过滤
      if (options?.maxAge) {
        const ageInDays = (Date.now() - memory.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
        if (ageInDays > options.maxAge) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * 批量更新记忆分数（基于访问模式）
   */
  async updateMemoryScores(memories: Memory[]): Promise<Memory[]> {
    // 这里可以添加更复杂的评分逻辑
    // 例如：基于用户反馈、访问模式等

    return memories;
  }
}
