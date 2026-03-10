import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// GET /api/memory/stats - 获取记忆统计
export async function GET() {
  try {
    const stats = memoryManager.getStats();

    return NextResponse.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('Error fetching memory stats:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch memory stats',
      },
      { status: 500 }
    );
  }
}
