# 个人助手 (Personal Assistant)

一个具有持久化记忆与人格固化体系的 AI 助手,基于 Next.js 和 Ant Design X 构建。

## 特性

- 🧠 **持久化记忆系统**: 记住你的对话和偏好
- 🎭 **人格固化**: 切换 AI 模型不影响助手的性格
- 🔄 **多模型支持**: 支持 Claude、OpenAI 等多种 AI 模型
- 💬 **流畅对话**: 基于 Ant Design X 的现代化聊天界面
- 🔒 **隐私优先**: 所有数据存储在本地

## 技术栈

- **前端**: Next.js 15 + React 19
- **UI**: Ant Design X + Ant Design
- **数据库**: SQLite (结构化数据) + 本地向量存储 (JSON 文件)
- **AI**: Anthropic SDK / OpenAI SDK（支持智谱AI等兼容接口）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.local.example` 为 `.env.local`:

```bash
cp .env.local.example .env.local
```

编辑 `.env.local` 并填入你的 API 密钥:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key
# 或
OPENAI_API_KEY=your_openai_api_key
```

### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000

## 项目结构

```
src/
├── app/              # Next.js App Router
├── components/       # React 组件
├── core/            # 核心业务逻辑
│   ├── memory/      # 记忆系统
│   └── layers/      # 分层处理
├── lib/             # 工具库
├── models/          # AI 模型抽象层
└── types/           # TypeScript 类型定义
```

## 配置 AI 模型

### 使用设置页面

1. 访问 http://localhost:3000/settings
2. 选择 AI 提供商和模型
3. 输入你的 API 密钥
4. 点击"测试连接"验证配置
5. 点击"保存配置"

### 使用环境变量

在 `.env.local` 文件中配置:

```env
# Claude (Anthropic)
ANTHROPIC_API_KEY=sk-ant-xxx
DEFAULT_MODEL_PROVIDER=claude
DEFAULT_MODEL_NAME=claude-3-5-sonnet-20241022

# OpenAI / 智谱AI
OPENAI_API_KEY=sk-xxx
OPENAI_API_BASE_URL=https://open.bigmodel.cn/api/coding/paas/v4/
DEFAULT_MODEL_PROVIDER=openai
DEFAULT_MODEL_NAME=glm-4-plus

# 嵌入模型（用于向量检索）
# 使用与主模型相同的 OPENAI_API_KEY 和 OPENAI_API_BASE_URL
# embedding 模型名称，如果不配置则使用默认值
EMBEDDING_MODEL=text-embedding-3-small

# 记忆提取模型（专门用于从对话中提取记忆）
# 使用较小的模型以提高效率和成本，如果不配置则使用主模型
MEMORY_MODEL_PROVIDER=openai
MEMORY_MODEL=qwen3.5-0.8b-mlx
```

**重要提示：**
- 向量检索使用本地 JSON 文件存储，无需额外数据库
- Embedding 模型会自动使用与主模型相同的 baseURL（如智谱AI的API地址）
- 记忆提取模型用于从对话中智能识别和提取有价值的信息
- 常用的 embedding 模型：
  - `text-embedding-3-small` (OpenAI官方，推荐)
  - `text-embedding-3-large` (OpenAI官方，精度更高)
  - `qwen3-embedding-0.6b-mxl` (智谱AI embedding 模型)
- 记忆提取模型建议使用小而快的模型：
  - `qwen3.5-0.8b-mlx` (智谱AI，推荐，小而快速)
  - `qwen3.5-9b` (如果你的配置中没有更小的模型)
- 如果 embedding API 不可用，系统将自动降级到关键词搜索
```

## API 接口

### 聊天接口

- `POST /api/chat/message` - 发送聊天消息（流式响应）
  - 请求体: `{ sessionId?: string, messages: Message[] }`
  - 响应: Server-Sent Events (SSE)

### 记忆管理接口

- `GET /api/memory/list` - 获取记忆列表
- `POST /api/memory/add` - 添加记忆
- `PUT /api/memory/update` - 更新记忆
- `DELETE /api/memory/delete?id={id}` - 删除记忆
- `POST /api/memory/search` - 搜索记忆
- `POST /api/memory/extract` - 从对话提取记忆
- `GET /api/memory/stats` - 获取记忆统计
- `GET /api/memory/test` - 测试记忆系统
- `GET /api/memory/test-retrieval?query=xxx` - 测试记忆检索功能
- `GET /api/memory/test-skill?message=xxx` - 测试AI主动记忆检索技能
- `GET /api/memory/test-vector?action=embedding&text=xxx` - 测试向量生成
- `GET /api/memory/test-vector?action=search&text=xxx` - 测试向量搜索
- `GET /api/memory/test-vector?action=stats` - 获取向量存储状态
- `GET /api/memory/debug-embedding?text=xxx` - **调试 Embedding API 配置**（推荐首先使用）

### 模型管理接口

- `GET /api/models` - 获取可用模型列表
- `GET /api/config` - 获取服务器配置
- `POST /api/models/test` - 测试模型连接

## 功能特性

### ✅ 已完成功能

#### 第一阶段：多模型抽象层
- ✅ 支持多个 AI 模型提供商（Claude、OpenAI、智谱AI）
- ✅ 统一的模型接口，易于扩展新的提供商
- ✅ 流式响应支持，实时显示 AI 回复
- ✅ 思考过程显示（Think 组件）
- ✅ 自定义 API 端点支持（支持智谱AI等）
- ✅ 环境变量配置管理
- ✅ 设置页面可视化配置
- ✅ 思考过程强制使用中文

#### 第二阶段：记忆系统
- ✅ SQLite 数据库存储
- ✅ 本地向量存储（JSON 文件 + 余弦相似度）
- ✅ OpenAI 兼容 Embedding API 支持
- ✅ 混合检索（向量 + 关键词）
- ✅ 记忆重要性评分
- ✅ 记忆提取（从对话中自动提取）
- ✅ 记忆管理界面
  - 记忆列表和统计
  - 记忆搜索
  - 记忆可视化
  - 记忆添加/编辑/删除
- ✅ 详细的记忆检索日志

#### 第三阶段：对话系统集成
- ✅ 记忆上下文注入到 AI 对话
- ✅ 对话历史持久化
- ✅ 自动记忆提取
- ✅ 会话管理
- ✅ 对话历史自动压缩（超过10000 tokens时触发）
- ✅ **AI 主动记忆检索能力（Skill + MCP）**
  - 智能判断何时检索记忆
  - 自动提取检索关键词
  - 将检索结果注入系统提示词
  - 支持多种记忆类型（事实、偏好、经历、决定）

#### 第四阶段：MCP 服务器
- ✅ 记忆检索 MCP 服务器
- ✅ 提供4个核心工具：
  - `search_memories` - 搜索记忆
  - `get_recent_memories` - 获取最近记忆
  - `get_important_memories` - 获取重要记忆
  - `add_memory` - 添加新记忆

### 🚧 待实现功能

#### 第四阶段：人格系统
- [ ] 人格配置界面
- [ ] 人格模板系统
- [ ] 人格一致性维护
- [ ] 人格影响回复风格

#### 第五阶段：优化与完善
- [ ] 性能优化
- [ ] 错误处理和日志
- [ ] 数据备份恢复
- [ ] 导入导出功能

## 使用指南

### 聊天功能

1. **开始对话**：在主页输入消息并发送
2. **查看思考过程**：AI 回复时会显示思考过程（可展开/折叠）
3. **新建对话**：点击左侧"新建对话"按钮
4. **AI 主动记忆检索**：
   - AI 会自动判断何时需要检索记忆
   - 支持的检索场景：
     - 个人信息询问（"我是谁？"、"我的工作是什么？"）
     - 偏好询问（"我喜欢吃什么？"、"我喜欢的音乐类型？"）
     - 经历询问（"我之前做过什么？"、"我们讨论过..."）
     - 时间和计划（"我几点上班？"、"明天有什么安排？"）
   - AI 会自动提取关键词并检索相关记忆
   - 检索结果会自动注入到系统提示词中
   - AI 会自然地引用记忆信息回答问题

### AI 主动记忆检索示例

**示例1：询问上班时间**
```
用户: 我几点上班？
AI: [检索记忆] 根据我的记录，你明天11点上班。
```

**示例2：询问偏好**
```
用户: 我喜欢吃什么？
AI: [检索记忆] 根据记忆，你喜欢火锅和日料。
```

**示例3：记录新信息**
```
用户: 记住明天11点上班
AI: 好的，我已经记住了你明天11点上班。[自动添加记忆]
```

### 记忆管理

1. **访问记忆管理**：点击顶部"记忆管理"按钮
2. **查看记忆**：浏览所有保存的记忆
3. **搜索记忆**：使用关键词搜索相关记忆
4. **可视化统计**：查看记忆类型分布和质量指标
5. **管理记忆**：添加、编辑或删除记忆

### 设置页面

1. **访问设置**：点击顶部"设置"按钮
2. **配置 AI 模型**：
   - 选择 AI 提供商（Claude/OpenAI）
   - 选择模型
   - 输入 API 密钥
3. **测试连接**：验证配置是否正确

## 记忆系统工作原理

### 记忆类型

- **事实 (fact)**：关于用户的事实信息（姓名、职业、年龄等）
- **偏好 (preference)**：用户的喜好（喜欢的食物、音乐、电影等）
- **经历 (experience)**：重要经历（参加过的活动、挑战等）
- **决定 (decision)**：重要决定和计划

### 记忆检索

1. **向量检索**：基于语义相似度检索相关记忆
2. **关键词检索**：基于关键词匹配检索记忆
3. **混合检索**：结合向量和关键词检索，提高准确性

### 记忆提取

- 自动从对话中提取有价值的信息
- 使用 AI 模型智能识别和分类记忆
- 自动评估记忆的重要性和置信度

### 记忆评分

记忆的优先级基于以下因素：
- **重要性**：1-10 分，越高越重要
- **置信度**：1-10 分，表示对记忆准确性的信心
- **访问频率**：经常访问的记忆优先级更高
- **时间衰减**：最近更新的记忆优先级更高

## 故障排查

### Embedding API 不工作

如果遇到 "No embedding data in response" 错误：

1. **首先使用调试接口检查配置**：
   ```bash
   curl "http://localhost:3000/api/memory/debug-embedding?text=测试"
   ```

   这会显示：
   - API 配置信息
   - 实际的响应格式
   - 检测到的数据格式
   - 是否成功提取到 embedding

2. **检查环境变量配置**：
   - 确保 `OPENAI_API_KEY` 已正确配置
   - 确保 `OPENAI_API_BASE_URL` 指向正确的 API 地址
   - 确保 `EMBEDDING_MODEL` 与您的 API 兼容

3. **常见问题**：

   **问题1：智谱AI embedding 模型不正确**
   ```
   错误：No embedding data in response
   解决：检查 EMBEDDING_MODEL 是否使用支持 embedding 的模型
   推荐：qwen3-embedding-0.6b-mxl
   ```

   **问题2：API 返回格式不兼容**
   ```
   解决：系统现在支持多种格式：
   - OpenAI 标准格式
   - 直接 embedding 格式
   - 智谱AI 格式
   如果仍然失败，使用调试接口查看实际格式
   ```

   **问题3：降级到关键词搜索**
   ```
   如果 embedding API 不可用，系统会自动降级到关键词搜索
   记忆功能仍然可以正常工作，只是没有语义检索能力
   ```

4. **测试不同模型**：
   ```bash
   # 在 .env.local 中尝试不同的 embedding 模型
   EMBEDDING_MODEL=text-embedding-3-small  # OpenAI 官方
   EMBEDDING_MODEL=qwen3-embedding-0.6b-mxl  # 智谱AI
   ```

### 记忆检索不到

1. **检查记忆是否保存**：
   ```bash
   curl "http://localhost:3000/api/memory/list"
   ```

2. **测试记忆检索**：
   ```bash
   curl "http://localhost:3000/api/memory/test-retrieval?query=上班"
   ```

3. **查看日志**：
   - 打开浏览器开发者工具
   - 查看Console标签页
   - 搜索 `[MemoryRetriever]` 查看检索日志

4. **手动添加测试记忆**：
   访问记忆管理页面，手动添加一条记忆：
   - 类型：decision
   - 内容：明天11点上班
   - 重要程度：8

   然后在对话中测试。

## 许可证

MIT
