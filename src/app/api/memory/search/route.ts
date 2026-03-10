import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// POST /api/memory/search - 搜索记忆
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, limit, minImportance, types } = body as {
      query: string;
      limit?: number;
      minImportance?: number;
      types?: string[];
    };

    if (!query) {
      return NextResponse.json(
        {
          success: false,
          error: 'Query is required',
        },
        { status: 400 }
      );
    }

    const results = await memoryManager.retrieveMemories(query, {
      limit,
      minImportance,
      types: types as any,
    });

    return NextResponse.json({
      success: true,
      data: results,
      count: results.length,
    });
  } catch (error) {
    console.error('Error searching memories:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to search memories',
      },
      { status: 500 }
    );
  }
}
