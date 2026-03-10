import { NextRequest, NextResponse } from 'next/server';
import { getEmbeddingService } from '@/lib/embedding';
import { getSimpleVectorStore } from '@/lib/simpleVector';

// GET /api/memory/test-vector - 测试向量存储和 embedding
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action') || 'test';
    const text = searchParams.get('text') || '上班时间';

    console.log('[Test Vector] Action:', action, 'Text:', text);

    if (action === 'embedding') {
      // 测试 embedding 生成
      console.log('[Test Vector] Testing embedding generation...');

      const embeddingService = getEmbeddingService();
      const vector = await embeddingService.embedText(text);

      console.log('[Test Vector] Embedding generated, dimensions:', vector.length);

      return NextResponse.json({
        success: true,
        data: {
          text,
          dimensions: vector.length,
          first5: vector.slice(0, 5),
          last5: vector.slice(-5),
        },
      });
    }

    if (action === 'search') {
      // 测试向量搜索
      console.log('[Test Vector] Testing vector search...');

      const embeddingService = getEmbeddingService();
      const queryVector = await embeddingService.embedText(text);

      const vectorStore = getSimpleVectorStore();
      const results = vectorStore.search('user_memories', queryVector, 5, 0.3);

      console.log('[Test Vector] Search results:', results.length);

      return NextResponse.json({
        success: true,
        data: {
          query: text,
          resultsCount: results.length,
          results: results.map(r => ({
            id: r.id,
            score: r.score,
            memoryId: r.metadata?.memory_id,
            content: r.metadata?.content?.substring(0, 50),
          })),
        },
      });
    }

    if (action === 'stats') {
      // 获取统计信息
      const vectorStore = getSimpleVectorStore();
      const collectionName = 'user_memories';

      // 由于 SimpleVectorStore 没有直接的 getCollectionSize 方法，我们通过 search 来获取
      // 这里我们返回基本信息

      return NextResponse.json({
        success: true,
        data: {
          collectionName,
          message: 'Vector store is ready',
          embeddingModel: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
          embeddingBaseURL: process.env.OPENAI_API_BASE_URL || 'default',
        },
      });
    }

    // 默认测试
    return NextResponse.json({
      success: true,
      data: {
        message: 'Vector store is working',
        actions: ['embedding', 'search', 'stats'],
        usage: '?action=embedding&text=xxx',
      },
    });
  } catch (error) {
    console.error('[Test Vector] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to test vector',
        details: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
