import { NextRequest, NextResponse } from 'next/server';
import { getEmbeddingService } from '@/lib/embedding';

// GET /api/memory/debug-embedding - 调试 embedding API 配置（使用 OpenAI SDK）
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action') || 'test';
    const testText = searchParams.get('text') || '测试文本';

    const apiKey = process.env.OPENAI_API_KEY;
    const baseURL = process.env.OPENAI_API_BASE_URL;
    const model = process.env.EMBEDDING_MODEL;

    console.log('[Debug Embedding] Configuration:', {
      hasApiKey: !!apiKey,
      apiKeyPrefix: apiKey ? `${apiKey.substring(0, 10)}...` : 'none',
      baseURL: baseURL || 'default (OpenAI)',
      model,
    });

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: 'OPENAI_API_KEY not configured',
      });
    }

    if (action === 'test') {
      // 使用 OpenAI SDK 的测试方法
      console.log('[Debug Embedding] Testing with OpenAI SDK...');

      const embeddingService = getEmbeddingService();
      const testResult = await embeddingService.test();

      if (testResult.success) {
        return NextResponse.json({
          success: true,
          message: 'Embedding API is working correctly',
          configuration: {
            baseURL: baseURL || 'default (OpenAI)',
            model: testResult.model,
          },
          result: {
            dimensions: testResult.dimensions,
            status: 'OK',
          },
        });
      } else {
        return NextResponse.json({
          success: false,
          error: testResult.error,
          configuration: {
            baseURL: baseURL || 'default (OpenAI)',
            model: testResult.model,
          },
          troubleshooting: {
            '401/认证失败': '检查 OPENAI_API_KEY 是否正确',
            '404/模型不存在': '检查 EMBEDDING_MODEL 配置，确保模型已加载',
            'No models loaded': '在 API 服务器上加载模型，例如：lms load qwen3-embedding-0.6b-mxl',
          },
        });
      }
    }

    if (action === 'embed') {
      // 生成实际的 embedding
      console.log('[Debug Embedding] Generating embedding for:', testText);

      const embeddingService = getEmbeddingService();
      const vector = await embeddingService.embedText(testText);

      return NextResponse.json({
        success: true,
        configuration: {
          baseURL: baseURL || 'default (OpenAI)',
          model,
        },
        result: {
          text: testText,
          dimensions: vector.length,
          sampleValues: vector.slice(0, 10),
          statistics: {
            min: Math.min(...vector),
            max: Math.max(...vector),
            mean: vector.reduce((a, b) => a + b, 0) / vector.length,
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Embedding debug endpoint',
      actions: {
        test: '测试 API 连接（推荐首先使用）',
        embed: '生成实际 embedding',
      },
      usage: '?action=test 或 ?action=embed&text=xxx',
    });
  } catch (error: any) {
    console.error('[Debug Embedding] Error:', error);

    return NextResponse.json({
      success: false,
      error: error.message,
      details: {
        name: error.name,
        status: error.status,
        code: error.code,
        type: error.type,
      },
      troubleshooting: {
        'No models loaded': '请在 API 服务器上加载 embedding 模型：lms load qwen3-embedding-0.6b-mxl',
        'model_not_found': '检查 EMBEDDING_MODEL 配置是否正确',
        'authentication': '检查 OPENAI_API_KEY 是否正确',
      },
    }, { status: 500 });
  }
}
