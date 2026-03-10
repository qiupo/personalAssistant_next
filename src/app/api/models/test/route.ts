import { NextRequest, NextResponse } from 'next/server';
import { ProviderFactory } from '@/models/providers';
import { ModelConfig, ModelProvider } from '@/models/types';

// POST /api/models/test - 测试模型连接
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { provider, model, apiKey } = body as {
      provider: ModelProvider;
      model: string;
      apiKey?: string;
    };

    if (!provider || !model) {
      return NextResponse.json(
        {
          success: false,
          error: 'Provider and model are required',
        },
        { status: 400 }
      );
    }

    // 获取 API Key
    let finalApiKey = apiKey;
    let finalBaseUrl;

    if (!finalApiKey) {
      switch (provider) {
        case 'claude':
          finalApiKey = process.env.ANTHROPIC_API_KEY;
          finalBaseUrl = process.env.ANTHROPIC_API_BASE_URL;
          break;
        case 'openai':
          finalApiKey = process.env.OPENAI_API_KEY;
          finalBaseUrl = process.env.OPENAI_API_BASE_URL;
          break;
      }
    }

    const config: ModelConfig = {
      provider,
      model,
      apiKey: finalApiKey,
      baseURL: finalBaseUrl,
    };

    // 创建 Provider 实例并测试连接
    const providerInstance = ProviderFactory.createProvider(provider, config);
    const isConnected = await providerInstance.testConnection();

    return NextResponse.json({
      success: isConnected,
      data: {
        provider,
        model,
        connected: isConnected,
      },
    });
  } catch (error) {
    console.error('Error testing model:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to test model',
      },
      { status: 500 }
    );
  }
}
