import { NextResponse } from 'next/server';
import { memoryManager } from '@/core/memory/MemoryManager';
import { conversationStorage } from '@/core/layers/ConversationStorage';

// GET /api/integration-test - 系统集成测试
export async function GET() {
  const results: {
    test: string;
    success: boolean;
    message: string;
    data?: any;
  }[] = [];

  try {
    // 1. 测试记忆添加
    const testMemory = await memoryManager.addMemory(
      'fact',
      '集成测试记忆：用户喜欢使用 TypeScript 开发应用',
      {
        importance: 8,
        confidence: 9,
      }
    );

    results.push({
      test: '记忆添加',
      success: true,
      message: '成功添加测试记忆',
      data: testMemory,
    });

    // 2. 测试记忆检索
    const retrieved = memoryManager.getMemory(testMemory.id);
    results.push({
      test: '记忆检索',
      success: !!retrieved,
      message: retrieved ? '成功检索记忆' : '检索失败',
      data: retrieved,
    });

    // 3. 测试记忆搜索
    const searchResults = await memoryManager.retrieveMemories('TypeScript', {
      limit: 5,
    });
    results.push({
      test: '记忆搜索',
      success: searchResults.length > 0,
      message: `找到 ${searchResults.length} 条相关记忆`,
      data: { count: searchResults.length, results: searchResults },
    });

    // 4. 测试对话存储
    const testSessionId = `test_session_${Date.now()}`;
    conversationStorage.saveMessage({
      sessionId: testSessionId,
      role: 'user',
      content: '我喜欢使用 TypeScript',
    });
    conversationStorage.saveMessage({
      sessionId: testSessionId,
      role: 'assistant',
      content: '我知道你喜欢使用 TypeScript，这是一个很好的选择！',
    });

    results.push({
      test: '对话存储',
      success: true,
      message: '成功保存测试对话',
      data: { sessionId: testSessionId },
    });

    // 5. 测试对话历史检索
    const history = conversationStorage.getConversationHistory(testSessionId);
    results.push({
      test: '对话历史检索',
      success: history.length === 2,
      message: `检索到 ${history.length} 条对话`,
      data: { count: history.length, history },
    });

    // 6. 测试统计信息
    const stats = memoryManager.getStats();
    results.push({
      test: '记忆统计',
      success: stats.total > 0,
      message: `系统中有 ${stats.total} 条记忆`,
      data: stats,
    });

    // 7. 测试记忆上下文构建
    const context = await memoryManager.getContext('用户使用什么编程语言？');
    results.push({
      test: '记忆上下文',
      success: context.includes('TypeScript'),
      message: '上下文包含相关信息',
      data: { context: context.substring(0, 200) + '...' },
    });

    // 总结
    const successCount = results.filter(r => r.success).length;
    const totalCount = results.length;

    return NextResponse.json({
      success: successCount === totalCount,
      message: `集成测试完成：${successCount}/${totalCount} 通过`,
      results,
    });
  } catch (error) {
    console.error('Integration test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Integration test failed',
        results,
      },
      { status: 500 }
    );
  }
}
