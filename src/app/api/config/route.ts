import { NextResponse } from 'next/server';

// GET /api/config - 获取当前的环境变量配置
export async function GET() {
  try {
    const config = {
      provider: process.env.DEFAULT_MODEL_PROVIDER || 'claude',
      model: process.env.DEFAULT_MODEL_NAME || 'claude-3-5-sonnet-20241022',
      hasApiKey: !!(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY),
      // 为了安全，不返回实际的 API Key
      configuredProviders: {
        claude: !!process.env.ANTHROPIC_API_KEY,
        openai: !!process.env.OPENAI_API_KEY,
      },
    };

    return NextResponse.json({
      success: true,
      data: config,
    });
  } catch (error) {
    console.error('Error fetching config:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch config',
      },
      { status: 500 }
    );
  }
}
