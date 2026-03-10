import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

// GET /api/test-stream - 测试本地 LLM 流式响应
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message } = body as { message: string };

    const client = new OpenAI({
      baseURL: 'http://192.168.123.229:1234/',
      apiKey: 'sk-lm-KZyECifb:hUG6RT0GmjPcOgJXASv2',
      dangerouslyAllowBrowser: true,
    });

    console.log('[Test Stream] Starting stream test');

    // 测试流式响应
    const stream = await client.chat.completions.create({
      model: 'qwen3.5-9b',
      messages: [{ role: 'user', content: message || '你好' }],
      stream: true,
    });

    const chunks: any[] = [];
    let chunkCount = 0;

    for await (const chunk of stream) {
      chunkCount++;
      if (chunkCount <= 10) {
        console.log('[Test Stream] Chunk:', chunkCount, JSON.stringify(chunk, null, 2));
      }
      chunks.push(chunk);
    }

    console.log('[Test Stream] Total chunks:', chunkCount);

    // 测试非流式响应
    const nonStream = await client.chat.completions.create({
      model: 'qwen3.5-9b',
      messages: [{ role: 'user', content: message || '你好' }],
      stream: false,
    });

    console.log('[Test Stream] Non-stream response:', JSON.stringify(nonStream, null, 2));

    return NextResponse.json({
      success: true,
      streamChunks: chunkCount,
      firstFewChunks: chunks.slice(0, 5),
      nonStreamResponse: nonStream,
    });
  } catch (error) {
    console.error('[Test Stream] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Stream test failed',
        details: error,
      },
      { status: 500 }
    );
  }
}
