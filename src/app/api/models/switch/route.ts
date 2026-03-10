import { NextRequest, NextResponse } from "next/server";
import { ProviderFactory } from "@/models/providers";
import { ModelConfig, ModelProvider } from "@/models/types";

// POST /api/models/switch - 切换当前使用的模型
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
          error: "Provider and model are required",
        },
        { status: 400 },
      );
    }

    // 获取 API Key (如果没有提供,从环境变量获取)
    let finalApiKey = apiKey;
    if (!finalApiKey) {
      switch (provider) {
        case "claude":
          finalApiKey = process.env.ANTHROPIC_API_KEY;
          break;
        case "openai":
          finalApiKey = process.env.OPENAI_API_KEY;
          break;
      }
    }

    let finalBaseUrl;
    switch (provider) {
      case "claude":
        finalBaseUrl = process.env.ANTHROPIC_API_BASE_URL;
        break;
      case "openai":
        finalBaseUrl = process.env.OPENAI_API_BASE_URL;
        break;
    }

    const config: ModelConfig = {
      provider,
      model,
      apiKey: finalApiKey,
      baseURL: finalBaseUrl,
    };

    // 验证配置
    const isValid = ProviderFactory.validateConfig(provider, config);
    if (!isValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid model configuration",
        },
        { status: 400 },
      );
    }

    // 创建 Provider 实例测试连接
    const providerInstance = ProviderFactory.createProvider(provider, config);
    const isConnected = await providerInstance.testConnection();

    if (!isConnected) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to connect to the model API",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        provider,
        model,
      },
    });
  } catch (error) {
    console.error("Error switching models:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to switch model",
      },
      { status: 500 },
    );
  }
}
