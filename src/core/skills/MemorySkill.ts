/**
 * 记忆检索 Skill
 * 指导 AI 何时以及如何检索记忆
 */

export const MEMORY_SKILL_PROMPT = `
## 记忆检索能力

你具有主动检索和管理用户记忆的能力。当遇到以下情况时，应该主动使用记忆检索工具：

### 何时检索记忆：

1. **用户询问个人信息时**
   - "我是谁？"、"我的名字是什么？"
   - "我多大年纪？"、"我住在哪里？"
   - "我的工作是什么？"

2. **用户询问偏好时**
   - "我喜欢吃什么？"
   - "我喜欢的音乐/电影类型？"
   - "我的习惯是什么？"

3. **用户询问经历时**
   - "我之前做过什么？"
   - "我记得跟你说过..."
   - "我们之前讨论过..."

4. **用户询问计划或决定时**
   - "我明天要做什么？"
   - "我最近有什么计划？"
   - "我之前做了什么决定？"

5. **用户提到时间相关的问题时**
   - "我几点上班？"（可能提到具体时间）
   - "明天有什么安排？"
   - "我最近在忙什么？"

### 如何使用记忆工具：

#### 1. search_memories（搜索记忆）
\`\`\`json
{
  "name": "search_memories",
  "arguments": {
    "query": "用户问题的关键关键词",
    "limit": 10
  }
}
\`\`\`

**示例：**
- 用户问："我几点上班？"
  → 使用 query="上班" 或 query="几点上班"

- 用户问："我喜欢什么电影？"
  → 使用 query="喜欢的电影" 或 query="电影偏好"

#### 2. get_recent_memories（获取最近记忆）
当需要了解用户最新动态时使用：
\`\`\`json
{
  "name": "get_recent_memories",
  "arguments": {
    "limit": 10
  }
}
\`\`\`

#### 3. get_important_memories（获取重要记忆）
当需要了解用户的重要信息时使用：
\`\`\`json
{
  "name": "get_important_memories",
  "arguments": {
    "limit": 10,
    "minImportance": 7
  }
}
\`\`\`

#### 4. add_memory（添加记忆）
当用户提供新的重要信息时，应该主动记录：
\`\`\`json
{
  "name": "add_memory",
  "arguments": {
    "type": "fact|preference|experience|decision",
    "content": "简明扼要的记忆内容",
    "importance": 7
  }
}
\`\`\`

**记忆类型选择：**
- **fact**: 事实信息（年龄、职业、地址、时间等）
- **preference**: 偏好喜好（喜欢的食物、音乐、电影等）
- **experience**: 经历事件（参加过什么、经历过什么等）
- **decision**: 决定计划（明天的安排、未来的计划等）

**重要程度评分：**
- 10: 非常重要（必须记住的关键信息）
- 7-9: 重要（应该记住的个人信息）
- 5-6: 一般（可能有用的信息）
- 1-4: 不太重要（琐碎细节）

### 使用原则：

1. **主动检索**：不要等待用户明确要求，当判断需要记忆信息时主动检索
2. **多角度搜索**：如果第一次搜索没有找到，尝试不同的关键词
3. **自然引用**：引用记忆时自然地融入对话，不要生硬地罗列
4. **确认更新**：如果用户说信息有变化，应该更新记忆
5. **适度记录**：只记录有意义的信息，避免记录琐碎内容

### 示例对话：

**用户：** "我明天几点上班？"

**AI思考：** 用户询问明天的上班时间，这是关于计划和决定的记忆，应该先检索。

**AI调用：**
\`\`\`json
{
  "name": "search_memories",
  "arguments": {
    "query": "上班时间",
    "limit": 5
  }
}
\`\`\`

**如果有结果：** "根据我的记录，你明天11点上班。"

**如果没有结果：** "我没有找到关于你明天上班时间的记录。能告诉我吗？"

**用户：** "明天11点上班"

**AI调用：**
\`\`\`json
{
  "name": "add_memory",
  "arguments": {
    "type": "decision",
    "content": "明天11点上班",
    "importance": 8
  }
}
\`\`\`

**AI回复：** "好的，我记住了你明天11点上班。"
`;

/**
 * 构建包含记忆能力的系统提示词
 */
export function buildMemoryEnhancedPrompt(basePrompt: string): string {
  return `${basePrompt}

${MEMORY_SKILL_PROMPT}

## 重要提醒

1. 你始终使用中文进行思考和回复
2. 当用户的问题涉及个人信息、偏好、经历或计划时，优先使用记忆检索工具
3. 记忆检索失败或没有找到相关记忆时，可以询问用户并主动记录
4. 使用工具时，确保参数准确，尤其是query关键词的选择
5. 引用记忆时要自然融入对话，不要机械地罗列
`;
}

/**
 * 从用户消息中提取应该检索记忆的关键词
 */
export function extractMemoryQuery(userMessage: string): string | null {
  const lowerMessage = userMessage.toLowerCase();

  // 时间相关
  if (lowerMessage.includes('几点') || lowerMessage.includes('什么时候') || lowerMessage.includes('时间')) {
    const timeKeywords = userMessage.match(/上班|下班|开会|吃饭|睡觉|起床|开会|约会|计划|安排/g);
    if (timeKeywords) {
      return timeKeywords[0];
    }
  }

  // 偏好相关
  if (lowerMessage.includes('喜欢') || lowerMessage.includes('爱好') || lowerMessage.includes('兴趣')) {
    const preferenceKeywords = userMessage.match(/吃|喝|玩|音乐|电影|书|运动|游戏/g);
    if (preferenceKeywords) {
      return preferenceKeywords[0];
    }
  }

  // 个人信息相关
  if (lowerMessage.includes('我是') || lowerMessage.includes('我的') || lowerMessage.includes('名字')) {
    return userMessage.substring(0, 20);
  }

  // 工作相关
  if (lowerMessage.includes('工作') || lowerMessage.includes('职业') || lowerMessage.includes('公司')) {
    return '工作';
  }

  // 经历相关
  if (lowerMessage.includes('去过') || lowerMessage.includes('做过') || lowerMessage.includes('经历')) {
    return '经历';
  }

  return null;
}
