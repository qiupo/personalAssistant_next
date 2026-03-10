import { NextRequest, NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';

// DELETE /api/memory/delete - 删除记忆
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Memory ID is required',
        },
        { status: 400 }
      );
    }

    const success = await memoryManager.deleteMemory(parseInt(id));

    if (!success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Memory not found or deletion failed',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Memory deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting memory:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete memory',
      },
      { status: 500 }
    );
  }
}
