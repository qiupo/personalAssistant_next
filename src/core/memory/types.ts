// 记忆系统类型定义

export type MemoryType = 'fact' | 'preference' | 'experience' | 'decision';

export interface Memory {
  id: number;
  type: MemoryType;
  content: string;
  importance: number; // 1-10
  confidence: number; // 1-10
  accessCount: number;
  createdAt: Date;
  updatedAt: Date;
  embeddingId?: string;
}

export interface MemorySearchResult {
  memory: Memory;
  score: number;
  matchType: 'vector' | 'keyword' | 'hybrid';
}

export interface MemoryExtractResult {
  memories: Omit<Memory, 'id' | 'accessCount' | 'createdAt' | 'updatedAt'>[];
  confidence: number;
}

export interface MemoryRetrievalOptions {
  limit?: number;
  minImportance?: number;
  minScore?: number;
  types?: MemoryType[];
  includeKeywords?: boolean;
  includeVectors?: boolean;
}

export interface ConversationContext {
  sessionId: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }>;
}
