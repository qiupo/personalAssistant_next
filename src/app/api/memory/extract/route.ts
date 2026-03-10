import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// POST /api/memory/extract - 从对话中提取记忆
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, autoSave } = body as {
      messages: Array<{ role: 'user' | 'assistant'; content: string }>;
      autoSave?: boolean;
    };

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Messages array is required',
        },
        { status: 400 }
      );
    }

    const memories = await memoryManager.extractFromConversation(
      {
        sessionId: Date.now().toString(),
        messages,
      },
      {
        autoSave,
      }
    );

    return NextResponse.json({
      success: true,
      data: memories,
      count: memories.length,
    });
  } catch (error) {
    console.error('Error extracting memories:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to extract memories',
      },
      { status: 500 }
    );
  }
}
