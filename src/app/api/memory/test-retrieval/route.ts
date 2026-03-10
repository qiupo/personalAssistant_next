import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// GET /api/memory/test-retrieval - 测试记忆检索
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('query') || '上班';

    console.log('[Test Retrieval] Testing memory retrieval with query:', query);

    // 1. 获取所有记忆
    const allMemories = memoryManager.getAllMemories();
    console.log('[Test Retrieval] Total memories in database:', allMemories.length);
    allMemories.forEach(m => {
      console.log('[Test Retrieval] Memory:', {
        id: m.id,
        type: m.type,
        content: m.content.substring(0, 50),
        importance: m.importance,
        embeddingId: m.embeddingId,
      });
    });

    // 2. 测试记忆检索
    const retrievedMemories = await memoryManager.retrieveMemories(query, {
      limit: 10,
      includeVectors: true,
      includeKeywords: true,
    });

    console.log('[Test Retrieval] Retrieved memories:', retrievedMemories.length);
    retrievedMemories.forEach(r => {
      console.log('[Test Retrieval] Result:', {
        id: r.memory.id,
        type: r.memory.type,
        content: r.memory.content.substring(0, 50),
        score: r.score,
        matchType: r.matchType,
      });
    });

    // 3. 测试上下文获取
    const context = await memoryManager.getContext(query, 2000);
    console.log('[Test Retrieval] Generated context length:', context.length);
    console.log('[Test Retrieval] Context preview:', context.substring(0, 200));

    return NextResponse.json({
      success: true,
      data: {
        totalMemories: allMemories.length,
        allMemories: allMemories.map(m => ({
          id: m.id,
          type: m.type,
          content: m.content,
          importance: m.importance,
          hasEmbedding: !!m.embeddingId,
        })),
        retrievedCount: retrievedMemories.length,
        retrievedMemories: retrievedMemories.map(r => ({
          id: r.memory.id,
          type: r.memory.type,
          content: r.memory.content,
          score: r.score,
          matchType: r.matchType,
        })),
        context: context,
        contextLength: context.length,
      },
    });
  } catch (error) {
    console.error('[Test Retrieval] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to test memory retrieval',
      },
      { status: 500 }
    );
  }
}
