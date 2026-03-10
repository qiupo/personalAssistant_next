import { getDatabase } from '@/lib/db';

export interface ChatMessage {
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

export class ConversationStorage {
  /**
   * 保存消息到数据库
   */
  saveMessage(message: ChatMessage): void {
    const db = getDatabase();

    const stmt = db.prepare(`
      INSERT INTO conversations (session_id, role, content, timestamp, memory_extracted)
      VALUES (?, ?, ?, ?, 0)
    `);

    stmt.run(
      message.sessionId,
      message.role,
      message.content,
      (message.timestamp || new Date()).toISOString()
    );
  }

  /**
   * 批量保存消息
   */
  saveMessages(messages: ChatMessage[]): void {
    const db = getDatabase();

    const stmt = db.prepare(`
      INSERT INTO conversations (session_id, role, content, timestamp, memory_extracted)
      VALUES (?, ?, ?, ?, 0)
    `);

    const transaction = db.transaction((msgs) => {
      for (const msg of msgs) {
        stmt.run(
          msg.sessionId,
          msg.role,
          msg.content,
          (msg.timestamp || new Date()).toISOString()
        );
      }
    });

    transaction(messages);
  }

  /**
   * 获取会话历史
   */
  getConversationHistory(
    sessionId: string,
    options?: { limit?: number }
  ): Array<{ role: 'user' | 'assistant'; content: string; timestamp: Date }> {
    const db = getDatabase();

    const query = `
      SELECT role, content, timestamp
      FROM conversations
      WHERE session_id = ?
      ORDER BY timestamp ASC
      ${options?.limit ? 'LIMIT ?' : ''}
    `;

    const stmt = db.prepare(query);
    const params: any[] = [sessionId];
    if (options?.limit) {
      params.push(options.limit);
    }

    const rows = stmt.all(...params) as any[];

    return rows.map(row => ({
      role: row.role,
      content: row.content,
      timestamp: new Date(row.timestamp),
    }));
  }

  /**
   * 获取最近的对话（用于提取记忆）
   */
  getRecentConversations(
    sessionId: string,
    count: number = 10
  ): Array<{ role: 'user' | 'assistant'; content: string }> {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT role, content
      FROM conversations
      WHERE session_id = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `);

    const rows = stmt.all(sessionId, count) as any[];

    // 返回正序（旧的在前）
    return rows.reverse().map(row => ({
      role: row.role,
      content: row.content,
    }));
  }

  /**
   * 标记消息已提取记忆
   */
  markAsExtracted(sessionId: string): void {
    const db = getDatabase();

    const stmt = db.prepare(`
      UPDATE conversations
      SET memory_extracted = 1
      WHERE session_id = ? AND memory_extracted = 0
    `);

    stmt.run(sessionId);
  }

  /**
   * 获取未提取记忆的消息
   */
  getUnextractedMessages(
    sessionId: string
  ): Array<{ role: 'user' | 'assistant'; content: string }> {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT role, content
      FROM conversations
      WHERE session_id = ? AND memory_extracted = 0
      ORDER BY timestamp ASC
    `);

    const rows = stmt.all(sessionId) as any[];

    return rows.map(row => ({
      role: row.role,
      content: row.content,
    }));
  }

  /**
   * 清除会话历史
   */
  clearSession(sessionId: string): void {
    const db = getDatabase();

    const stmt = db.prepare('DELETE FROM conversations WHERE session_id = ?');
    stmt.run(sessionId);
  }

  /**
   * 创建或更新会话记录
   */
  updateSession(sessionId: string, title?: string): void {
    const db = getDatabase();

    // 检查会话是否存在
    const checkStmt = db.prepare('SELECT id FROM sessions WHERE id = ?');
    const exists = checkStmt.get(sessionId);

    if (exists) {
      // 更新会话
      const updateStmt = db.prepare(`
        UPDATE sessions
        SET title = COALESCE(?, title),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      updateStmt.run(title, sessionId);
    } else {
      // 创建会话
      const insertStmt = db.prepare(`
        INSERT INTO sessions (id, title, created_at, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);
      insertStmt.run(sessionId, title || sessionId);
    }
  }

  /**
   * 获取所有会话
   */
  getAllSessions(): Array<{
    id: string;
    title: string;
    createdAt: Date;
    updatedAt: Date;
  }> {
    const db = getDatabase();

    const stmt = db.prepare(`
      SELECT id, title, created_at as createdAt, updated_at as updatedAt
      FROM sessions
      ORDER BY updated_at DESC
    `);

    const rows = stmt.all() as any[];

    return rows.map(row => ({
      ...row,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    }));
  }
}

export const conversationStorage = new ConversationStorage();
