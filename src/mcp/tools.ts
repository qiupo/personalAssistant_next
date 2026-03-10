import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { memoryManager } from '@/core/memory/MemoryManager';

/**
 * 记忆检索 MCP 服务器
 * 提供工具让 AI 主动检索和管理记忆
 */
export class MemoryMCPServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'memory-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
  }

  private setupHandlers() {
    // 列出可用工具
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'search_memories',
            description: '搜索用户的记忆信息。当用户询问关于他们的信息、偏好、经历或计划时使用此工具。',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: '搜索关键词或问题，例如："几点上班"、"喜欢的食物"、"明天的计划"',
                },
                limit: {
                  type: 'number',
                  description: '返回结果的最大数量，默认为10',
                  default: 10,
                },
              },
              required: ['query'],
            },
          },
          {
            name: 'get_recent_memories',
            description: '获取最近添加的记忆信息。用于了解用户的最新动态。',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: '返回结果的最大数量，默认为10',
                  default: 10,
                },
                type: {
                  type: 'string',
                  description: '记忆类型：fact(事实)、preference(偏好)、experience(经历)、decision(决定)',
                  enum: ['fact', 'preference', 'experience', 'decision'],
                },
              },
              required: [],
            },
          },
          {
            name: 'get_important_memories',
            description: '获取重要程度高的记忆信息。用于了解用户的重要信息。',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: '返回结果的最大数量，默认为10',
                  default: 10,
                },
                minImportance: {
                  type: 'number',
                  description: '最低重要程度（1-10），默认为7',
                  default: 7,
                },
              },
              required: [],
            },
          },
          {
            name: 'add_memory',
            description: '添加新的记忆。当用户提供新的重要信息、表达偏好、分享经历或做出决定时使用。',
            inputSchema: {
              type: 'object',
              properties: {
                type: {
                  type: 'string',
                  description: '记忆类型：fact(事实)、preference(偏好)、experience(经历)、decision(决定)',
                  enum: ['fact', 'preference', 'experience', 'decision'],
                },
                content: {
                  type: 'string',
                  description: '记忆的具体内容，简洁明了',
                },
                importance: {
                  type: 'number',
                  description: '重要程度（1-10），10为最重要',
                  default: 5,
                },
              },
              required: ['type', 'content'],
            },
          },
        ],
      };
    });

    // 处理工具调用
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'search_memories': {
            const query = args?.query as string;
            const limit = args?.limit as number || 10;

            if (!query) {
              throw new Error('Query is required for search_memories');
            }

            const results = await memoryManager.retrieveMemories(query, {
              limit,
              includeVectors: true,
              includeKeywords: true,
            });

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    query,
                    count: results.length,
                    memories: results.map(r => ({
                      type: r.memory.type,
                      content: r.memory.content,
                      importance: r.memory.importance,
                      matchType: r.matchType,
                      score: r.score,
                    })),
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_recent_memories': {
            const limit = args?.limit as number || 10;
            const type = args?.type as any;

            const memories = memoryManager.getRecentMemories({ limit, type });

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    count: memories.length,
                    memories: memories.map(m => ({
                      type: m.type,
                      content: m.content,
                      importance: m.importance,
                      createdAt: m.createdAt,
                    })),
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_important_memories': {
            const limit = args?.limit as number || 10;
            const minImportance = args?.minImportance as number || 7;

            const memories = memoryManager.getImportantMemories({ limit, minImportance });

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    count: memories.length,
                    memories: memories.map(m => ({
                      type: m.type,
                      content: m.content,
                      importance: m.importance,
                    })),
                  }, null, 2),
                },
              ],
            };
          }

          case 'add_memory': {
            const type = args?.type as any;
            const content = args?.content as string;
            const importance = args?.importance as number || 5;

            if (!type || !content) {
              throw new Error('Type and content are required for add_memory');
            }

            const memory = await memoryManager.addMemory(type, content, {
              importance,
              confidence: 8,
            });

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    memory: {
                      id: memory.id,
                      type: memory.type,
                      content: memory.content,
                      importance: memory.importance,
                    },
                  }, null, 2),
                },
              ],
            };
          }

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
              }, null, 2),
            },
          ],
          isError: true,
        };
      }
    });
  }

  /**
   * 启动服务器（使用stdio传输）
   */
  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Memory MCP Server running on stdio');
  }

  /**
   * 获取工具列表（用于function calling）
   */
  getTools() {
    return [
      {
        name: 'search_memories',
        description: '搜索用户的记忆信息。当用户询问关于他们的信息、偏好、经历或计划时使用此工具。',
        parameters: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: '搜索关键词或问题',
            },
            limit: {
              type: 'number',
              description: '返回结果的最大数量，默认为10',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_recent_memories',
        description: '获取最近添加的记忆信息',
        parameters: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: '返回结果的最大数量',
            },
            type: {
              type: 'string',
              description: '记忆类型',
              enum: ['fact', 'preference', 'experience', 'decision'],
            },
          },
        },
      },
      {
        name: 'add_memory',
        description: '添加新的记忆',
        parameters: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              description: '记忆类型',
              enum: ['fact', 'preference', 'experience', 'decision'],
            },
            content: {
              type: 'string',
              description: '记忆内容',
            },
            importance: {
              type: 'number',
              description: '重要程度',
            },
          },
          required: ['type', 'content'],
        },
      },
    ];
  }
}

export const memoryMCPServer = new MemoryMCPServer();
