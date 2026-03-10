import { NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// GET /api/memory/test - 测试记忆系统
export async function GET() {
  try {
    // 测试添加记忆
    const testMemory = await memoryManager.addMemory(
      'fact',
      '测试记忆：这是一个测试记忆，用于验证记忆系统是否正常工作',
      {
        importance: 7,
        confidence: 8,
      }
    );

    // 测试获取记忆
    const retrieved = memoryManager.getMemory(testMemory.id);

    // 测试获取统计
    const stats = memoryManager.getStats();

    return NextResponse.json({
      success: true,
      message: '记忆系统测试成功',
      data: {
        addedMemory: testMemory,
        retrievedMemory: retrieved,
        stats,
      },
    });
  } catch (error) {
    console.error('Memory system test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Memory system test failed',
      },
      { status: 500 }
    );
  }
}
