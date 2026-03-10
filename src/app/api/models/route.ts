import { NextRequest, NextResponse } from 'next/server';
import { ProviderFactory } from '@/models/providers';

// GET /api/models - 获取可用的模型列表
export async function GET(request: NextRequest) {
  try {
    const availableModels = ProviderFactory.getAvailableModels();

    return NextResponse.json({
      success: true,
      data: availableModels,
    });
  } catch (error) {
    console.error('Error fetching models:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch models',
      },
      { status: 500 }
    );
  }
}
