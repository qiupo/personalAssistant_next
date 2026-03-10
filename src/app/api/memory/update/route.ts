import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// PUT /api/memory/update - 更新记忆
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, type, content, importance, confidence } = body as {
      id: number;
      type?: string;
      content?: string;
      importance?: number;
      confidence?: number;
    };

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Memory ID is required',
        },
        { status: 400 }
      );
    }

    const memory = await memoryManager.updateMemory(id, {
      type: type as any,
      content,
      importance,
      confidence,
    });

    if (!memory) {
      return NextResponse.json(
        {
          success: false,
          error: 'Memory not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: memory,
    });
  } catch (error) {
    console.error('Error updating memory:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update memory',
      },
      { status: 500 }
    );
  }
}
