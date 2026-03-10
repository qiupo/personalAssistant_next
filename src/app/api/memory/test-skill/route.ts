import { NextRequest, NextResponse } from 'next/server';
import { orchestrateMemoryRetrieval } from '@/core/skills/MemorySkillOrchestrator';

// GET /api/memory/test-skill?message=xxx - 测试记忆检索技能
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const message = searchParams.get('message') || '我几点上班？';

    console.log('[Test Memory Skill] Testing with message:', message);

    // 测试记忆检索编排
    const result = await orchestrateMemoryRetrieval(message);

    console.log('[Test Memory Skill] Result:', result);

    return NextResponse.json({
      success: true,
      data: {
        message,
        shouldRetrieve: result.shouldRetrieve,
        query: result.query,
        retrievedMemories: result.retrievedMemories,
        hasMemories: !!result.retrievedMemories,
        memoryCount: result.retrievedMemories ? result.retrievedMemories.split('\n').length : 0,
      },
    });
  } catch (error) {
    console.error('[Test Memory Skill] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to test memory skill',
      },
      { status: 500 }
    );
  }
}
