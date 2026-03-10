import { MemoryStorage } from './MemoryStorage';
import { VectorStore } from './VectorStore';
import { MemoryRetriever } from './MemoryRetriever';
import { MemoryExtractor } from './MemoryExtractor';
import { MemoryScorer } from './MemoryScorer';
import { Memory, MemoryType, ConversationContext } from './types';

/**
 * 记忆管理器 - 统一接口
 */
export class MemoryManager {
  private storage: MemoryStorage;
  private vectorStore: VectorStore;
  private retriever: MemoryRetriever;
  private extractor: MemoryExtractor;
  private scorer: MemoryScorer;

  constructor() {
    this.storage = new MemoryStorage();
    this.vectorStore = new VectorStore();
    this.retriever = new MemoryRetriever();
    this.extractor = new MemoryExtractor();
    this.scorer = new MemoryScorer();
  }

  // ==================== 基本操作 ====================

  /**
   * 添加记忆
   */
  async addMemory(
    type: MemoryType,
    content: string,
    options?: {
      importance?: number;
      confidence?: number;
      enableVector?: boolean;
    }
  ): Promise<Memory> {
    console.log('[MemoryManager] Adding memory:', { type, content: content.substring(0, 50), options });

    const memory = this.storage.addMemory({
      type,
      content,
      importance: options?.importance || 5,
      confidence: options?.confidence || 5,
    });

    console.log('[MemoryManager] Memory saved to SQLite:', { id: memory.id, type, content: memory.content });

    // 添加到向量数据库（可选，失败不影响主流程）
    if (options?.enableVector !== false) {
      try {
        console.log('[MemoryManager] Adding memory to vector store...');
        const embeddingId = await this.vectorStore.addMemory(
          memory.id,
          content,
          { type, importance: memory.importance }
        );

        console.log('[MemoryManager] Memory added to vector store, embeddingId:', embeddingId);

        // 更新 embedding_id
        this.storage.updateMemory(memory.id, { embeddingId });
      } catch (error) {
        // 向量存储失败不影响记忆保存，只记录警告
        console.warn('[MemoryManager] Vector storage unavailable, memory saved to SQLite only:', error);
      }
    }

    return memory;
  }

  /**
   * 获取记忆
   */
  getMemory(id: number): Memory | null {
    return this.storage.getMemoryById(id);
  }

  /**
   * 更新记忆
   */
  async updateMemory(
    id: number,
    updates: Partial<Pick<Memory, 'type' | 'content' | 'importance' | 'confidence'>>
  ): Promise<Memory | null> {
    const memory = this.storage.getMemoryById(id);
    if (!memory) return null;

    // 更新 SQLite
    const updated = this.storage.updateMemory(id, updates);

    // 如果内容变化，更新向量
    if (updates.content && updated) {
      try {
        await this.vectorStore.updateMemory(
          id,
          updates.content,
          { type: updated.type, importance: updated.importance }
        );
      } catch (error) {
        console.error('Failed to update vector:', error);
      }
    }

    return updated;
  }

  /**
   * 删除记忆
   */
  async deleteMemory(id: number): Promise<boolean> {
    // 删除向量
    try {
      await this.vectorStore.deleteMemory(id);
    } catch (error) {
      console.error('Failed to delete vector:', error);
    }

    // 删除记录
    return this.storage.deleteMemory(id);
  }

  // ==================== 检索操作 ====================

  /**
   * 检索相关记忆
   */
  async retrieveMemories(
    query: string,
    options?: {
      limit?: number;
      minImportance?: number;
      types?: MemoryType[];
    }
  ) {
    return this.retriever.retrieveMemories(query, options);
  }

  /**
   * 获取相关上下文（用于 AI 对话）
   */
  async getContext(query: string, maxTokens?: number): Promise<string> {
    return this.retriever.getRelevantContext(query, maxTokens);
  }

  /**
   * 获取最近记忆
   */
  getRecentMemories(options?: { limit?: number; type?: MemoryType }): Memory[] {
    return this.retriever.getRecentMemories(options);
  }

  /**
   * 获取重要记忆
   */
  getImportantMemories(options?: { limit?: number; minImportance?: number }): Memory[] {
    return this.retriever.getImportantMemories(options);
  }

  // ==================== 提取操作 ====================

  /**
   * 从对话中提取记忆
   */
  async extractFromConversation(
    conversation: ConversationContext,
    options?: {
      autoSave?: boolean;
      maxMemories?: number;
    }
  ): Promise<Memory[]> {
    const extracted = await this.extractor.extractMemories(
      conversation.messages.map(m => ({
        role: m.role,
        content: m.content,
      })),
      {
        maxMemories: options?.maxMemories,
      }
    );

    if (!options?.autoSave) {
      return extracted as Memory[];
    }

    // 自动保存提取的记忆
    const saved: Memory[] = [];
    for (const mem of extracted) {
      try {
        const memory = await this.addMemory(
          mem.type,
          mem.content,
          {
            importance: mem.importance,
            confidence: mem.confidence,
          }
        );
        saved.push(memory);
      } catch (error) {
        console.error('Failed to save extracted memory:', error);
      }
    }

    return saved;
  }

  /**
   * 从单条消息提取记忆
   */
  async extractFromMessage(
    userMessage: string,
    assistantMessage?: string,
    options?: { autoSave?: boolean }
  ): Promise<Memory[]> {
    const extracted = await this.extractor.extractFromMessage(userMessage, assistantMessage);

    if (!options?.autoSave) {
      return extracted as Memory[];
    }

    const saved: Memory[] = [];
    for (const mem of extracted) {
      try {
        const memory = await this.addMemory(
          mem.type,
          mem.content,
          {
            importance: mem.importance,
            confidence: mem.confidence,
          }
        );
        saved.push(memory);
      } catch (error) {
        console.error('Failed to save extracted memory:', error);
      }
    }

    return saved;
  }

  // ==================== 统计操作 ====================

  /**
   * 获取记忆统计
   */
  getStats() {
    return this.storage.getMemoryStats();
  }

  /**
   * 获取所有记忆
   */
  getAllMemories(options?: { type?: MemoryType; minImportance?: number }): Memory[] {
    return this.storage.getAllMemories(options);
  }

  // ==================== 批量操作 ====================

  /**
   * 批量导入记忆
   */
  async importMemories(
    memories: Array<{
      type: MemoryType;
      content: string;
      importance?: number;
      confidence?: number;
    }>
  ): Promise<Memory[]> {
    const imported: Memory[] = [];

    for (const mem of memories) {
      try {
        const memory = await this.addMemory(
          mem.type,
          mem.content,
          {
            importance: mem.importance,
            confidence: mem.confidence,
          }
        );
        imported.push(memory);
      } catch (error) {
        console.error('Failed to import memory:', error);
      }
    }

    return imported;
  }

  /**
   * 清空所有记忆
   */
  async clearAll(): Promise<void> {
    // 清空向量数据库
    try {
      await this.vectorStore.clear();
    } catch (error) {
      console.error('Failed to clear vector store:', error);
    }

    // 清空 SQLite
    const db = this.storage.getMemoryById(1);
    if (db) {
      const Database = require('better-sqlite3');
      const dbPath = process.env.DATABASE_PATH || './data/db/assistant.db';
      const database = new Database(dbPath);
      database.exec('DELETE FROM user_memories');
      database.close();
    }
  }
}

// 导出单例
export const memoryManager = new MemoryManager();
