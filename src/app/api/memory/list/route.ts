import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// GET /api/memory/list - 获取记忆列表
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const minImportance = searchParams.get('minImportance');
    const limit = searchParams.get('limit');

    const memories = memoryManager.getAllMemories({
      type: (type || undefined) as any,
      minImportance: minImportance ? parseInt(minImportance) : undefined,
    }).slice(0, limit ? parseInt(limit) : undefined);

    return NextResponse.json({
      success: true,
      data: memories,
      count: memories.length,
    });
  } catch (error) {
    console.error('Error fetching memories:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch memories',
      },
      { status: 500 }
    );
  }
}
