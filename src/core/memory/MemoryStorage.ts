import { getDatabase } from '@/lib/db';
import { Memory, MemoryType } from './types';

export class MemoryStorage {
  /**
   * 添加记忆
   */
  addMemory(memory: Omit<Memory, 'id' | 'accessCount' | 'createdAt' | 'updatedAt'>): Memory {
    const db = getDatabase();

    const stmt = db.prepare(`
      INSERT INTO user_memories (type, content, importance, confidence, embedding_id)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      memory.type,
      memory.content,
      memory.importance,
      memory.confidence,
      memory.embeddingId || null
    );

    return this.getMemoryById(result.lastInsertRowid as number);
  }

  /**
   * 根据 ID 获取记忆
   */
  getMemoryById(id: number): Memory | null {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT id, type, content, importance, confidence,
             access_count as accessCount,
             created_at as createdAt, updated_at as updatedAt,
             embedding_id as embeddingId
      FROM user_memories
      WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    return {
      ...row,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    };
  }

  /**
   * 获取所有记忆
   */
  getAllMemories(options?: { type?: MemoryType; minImportance?: number; limit?: number }): Memory[] {
    const db = getDatabase();

    let query = `
      SELECT id, type, content, importance, confidence,
             access_count as accessCount,
             created_at as createdAt, updated_at as updatedAt,
             embedding_id as embeddingId
      FROM user_memories
      WHERE 1=1
    `;
    const params: any[] = [];

    if (options?.type) {
      query += ' AND type = ?';
      params.push(options.type);
    }

    if (options?.minImportance) {
      query += ' AND importance >= ?';
      params.push(options.minImportance);
    }

    query += ' ORDER BY importance DESC, updated_at DESC';

    if (options?.limit) {
      query += ' LIMIT ?';
      params.push(options.limit);
    }

    const stmt = db.prepare(query);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => ({
      ...row,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    }));
  }

  /**
   * 更新记忆
   */
  updateMemory(id: number, updates: Partial<Omit<Memory, 'id' | 'createdAt'>>): Memory | null {
    const db = getDatabase();

    const fields: string[] = [];
    const params: any[] = [];

    if (updates.type !== undefined) {
      fields.push('type = ?');
      params.push(updates.type);
    }

    if (updates.content !== undefined) {
      fields.push('content = ?');
      params.push(updates.content);
    }

    if (updates.importance !== undefined) {
      fields.push('importance = ?');
      params.push(updates.importance);
    }

    if (updates.confidence !== undefined) {
      fields.push('confidence = ?');
      params.push(updates.confidence);
    }

    if (updates.embeddingId !== undefined) {
      fields.push('embedding_id = ?');
      params.push(updates.embeddingId);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');

    if (fields.length === 0) return this.getMemoryById(id);

    params.push(id);

    const stmt = db.prepare(`
      UPDATE user_memories
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...params);

    return this.getMemoryById(id);
  }

  /**
   * 删除记忆
   */
  deleteMemory(id: number): boolean {
    const db = getDatabase();

    const stmt = db.prepare('DELETE FROM user_memories WHERE id = ?');
    const result = stmt.run(id);

    return result.changes > 0;
  }

  /**
   * 增加访问计数
   */
  incrementAccessCount(id: number): void {
    const db = getDatabase();

    const stmt = db.prepare(`
      UPDATE user_memories
      SET access_count = access_count + 1
      WHERE id = ?
    `);

    stmt.run(id);
  }

  /**
   * 搜索记忆（关键词匹配）
   */
  searchMemories(keyword: string, options?: { limit?: number }): Memory[] {
    const db = getDatabase();

    const query = `
      SELECT id, type, content, importance, confidence,
             access_count as accessCount,
             created_at as createdAt, updated_at as updatedAt,
             embedding_id as embeddingId
      FROM user_memories
      WHERE content LIKE ?
      ORDER BY importance DESC, access_count DESC
      ${options?.limit ? 'LIMIT ?' : ''}
    `;

    const params: any[] = [`%${keyword}%`];
    if (options?.limit) {
      params.push(options.limit);
    }

    const stmt = db.prepare(query);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => ({
      ...row,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    }));
  }

  /**
   * 获取记忆统计
   */
  getMemoryStats(): {
    total: number;
    byType: Record<MemoryType, number>;
    avgImportance: number;
    avgConfidence: number;
  } {
    const db = getDatabase();

    const totalStmt = db.prepare('SELECT COUNT(*) as count FROM user_memories');
    const { count: total } = totalStmt.get() as { count: number };

    const typeStmt = db.prepare(`
      SELECT type, COUNT(*) as count
      FROM user_memories
      GROUP BY type
    `);
    const typeRows = typeStmt.all() as any[];
    const byType: Record<string, number> = {
      fact: 0,
      preference: 0,
      experience: 0,
      decision: 0,
    };

    typeRows.forEach(row => {
      byType[row.type] = row.count;
    });

    const avgStmt = db.prepare(`
      SELECT
        AVG(importance) as avgImportance,
        AVG(confidence) as avgConfidence
      FROM user_memories
    `);
    const avgRow = avgStmt.get() as any;

    return {
      total,
      byType: byType as Record<MemoryType, number>,
      avgImportance: avgRow?.avgImportance || 0,
      avgConfidence: avgRow?.avgConfidence || 0,
    };
  }
}
