import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';
import { MemoryType } from '@/core/memory/types';

// POST /api/memory/add - 添加记忆
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, content, importance, confidence } = body as {
      type: MemoryType;
      content: string;
      importance?: number;
      confidence?: number;
    };

    if (!type || !content) {
      return NextResponse.json(
      {
        success: false,
        error: 'Type and content are required',
      },
      { status: 400 }
      );
    }

    const memory = await memoryManager.addMemory(type, content, {
      importance,
      confidence,
    });

    return NextResponse.json({
      success: true,
      data: memory,
    });
  } catch (error) {
    console.error('Error adding memory:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add memory',
      },
      { status: 500 }
    );
  }
}
