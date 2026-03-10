"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Bubble, Conversations, Sender, Think } from "@ant-design/x";
import { Button, Card, Space, Modal, App } from "antd";
import {
  RobotOutlined,
  UserOutlined,
  SettingOutlined,
  DatabaseOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import SettingsModal from "@/components/SettingsModal";
import MemoryModal from "@/components/MemoryModal";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  timestamp: Date;
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
}

export default function Home() {
  const { message: appMessage } = App.useApp();

  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: "1",
      title: "新对话",
      messages: [],
    },
  ]);
  const [activeConversationId, setActiveConversationId] = useState("1");
  const [loading, setLoading] = useState(false);
  const [currentResponse, setCurrentResponse] = useState("");
  const [currentThinking, setCurrentThinking] = useState("");
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [memoryModalVisible, setMemoryModalVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const senderRef = useRef<any>(null);

  // 获取当前活跃对话（使用 useMemo 优化性能）
  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeConversationId);
  }, [conversations, activeConversationId]);

  // 添加消息到对话
  const addMessage = (
    role: "user" | "assistant",
    content: string,
    thinking?: string,
  ) => {
    console.log('[Add Message] Role:', role, 'Conversation ID:', activeConversationId);

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === activeConversationId) {
          const newMessage: Message = {
            id: `${Date.now()}_${role}`,
            role,
            content,
            thinking,
            timestamp: new Date(),
          };

          const updatedMessages = [...conv.messages, newMessage];

          // 如果是第一条用户消息,更新对话标题
          let updatedTitle = conv.title;
          if (role === "user" && conv.messages.length === 0) {
            updatedTitle =
              content.slice(0, 30) + (content.length > 30 ? "..." : "");
            console.log('[Add Message] Updated conversation title:', updatedTitle);
          }

          console.log('[Add Message] Message added. Total messages:', updatedMessages.length);

          return {
            ...conv,
            title: updatedTitle,
            messages: updatedMessages,
          };
        }
        return conv;
      }),
    );
  };

  // 停止生成
  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setLoading(false);

      // 如果有部分回复，保存它
      if (currentResponse || currentThinking) {
        addMessage("assistant", currentResponse, currentThinking || undefined);
      }
      setCurrentResponse("");
      setCurrentThinking("");
    }
  };

  // 发送消息
  const handleSend = async (content: string) => {
    if (!content.trim() || loading) return;

    console.log('[Send Message] Sending:', content);

    // 添加用户消息
    addMessage("user", content);

    // 清空输入框
    if (senderRef.current) {
      senderRef.current.clear();
      console.log('[Send Message] Input cleared');
    }

    // 显示加载状态
    setLoading(true);
    setCurrentResponse("");
    setCurrentThinking("");

    // 创建新的 AbortController
    abortControllerRef.current = new AbortController();
    console.log('[Send Message] AbortController created, loading set to true');

    try {
      // 获取当前对话的最新消息
      const currentConversation = conversations.find(c => c.id === activeConversationId);
      const historyMessages = currentConversation?.messages || [];

      console.log('[Send Message] History messages count:', historyMessages.length);

      // 调用聊天 API
      const response = await fetch("/api/chat/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: activeConversationId,
          messages: [
            ...historyMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: "user", content },
          ],
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let assistantMessage = "";
      let assistantThinking = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);

              // 处理思考过程
              if (parsed.thinking) {
                assistantThinking += parsed.thinking;
                setCurrentThinking(assistantThinking); // 更新思考过程
              }

              // 处理正式内容
              if (parsed.content) {
                assistantMessage += parsed.content;
                setCurrentResponse(assistantMessage); // 更新正式内容
              }
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      }

      // 添加助手消息
      addMessage("assistant", assistantMessage, assistantThinking || undefined);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Request was aborted');
      } else {
        console.error("Error sending message:", error);
        appMessage.error("发送消息失败,请检查 API 配置");
      }
    } finally {
      setLoading(false);
      setCurrentResponse("");
      setCurrentThinking("");
      abortControllerRef.current = null;
    }
  };

  // 创建新对话
  const handleNewConversation = () => {
    const newId = `${Date.now()}`;
    const newConversation: Conversation = {
      id: newId,
      title: "新对话",
      messages: [],
    };

    // 如果正在加载，先停止
    if (loading && abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setConversations((prev) => [...prev, newConversation]);
    setActiveConversationId(newId);

    // 清空当前状态
    setCurrentResponse("");
    setCurrentThinking("");
    setLoading(false);

    console.log('[New Conversation] Created with ID:', newId);
  };

  // 切换对话
  const handleConversationChange = (id: string) => {
    // 如果正在加载，先停止
    if (loading && abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setLoading(false);
      setCurrentResponse("");
      setCurrentThinking("");
    }

    setActiveConversationId(id);
    console.log('[Conversation Change] Switched to ID:', id);
  };

  // 删除对话
  const handleDeleteConversation = (id: string) => {
    setConversationToDelete(id);
    setDeleteConfirmVisible(true);
  };

  // 确认删除对话
  const confirmDeleteConversation = () => {
    if (!conversationToDelete) return;

    console.log('[Delete Conversation] Deleting conversation:', conversationToDelete);

    // 如果正在加载，先停止
    if (loading && abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setLoading(false);
      setCurrentResponse("");
      setCurrentThinking("");
    }

    setConversations((prev) => {
      const newConversations = prev.filter((conv) => conv.id !== conversationToDelete);

      // 如果删除的是当前对话，切换到第一个对话
      if (conversationToDelete === activeConversationId) {
        if (newConversations.length > 0) {
          setActiveConversationId(newConversations[0].id);
        } else {
          // 如果没有对话了，创建一个新对话
          const newId = `${Date.now()}`;
          const newConversation: Conversation = {
            id: newId,
            title: "新对话",
            messages: [],
          };
          setActiveConversationId(newId);
          return [...newConversations, newConversation];
        }
      }

      return newConversations;
    });

    appMessage.success("对话已删除");
    setDeleteConfirmVisible(false);
    setConversationToDelete(null);
  };

  // 取消删除对话
  const cancelDeleteConversation = () => {
    setDeleteConfirmVisible(false);
    setConversationToDelete(null);
  };

  return (
    <App>
      <div
        style={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
      {/* 顶部导航栏 */}
      <Card
        size="small"
        style={{
          borderRadius: 0,
          borderBottom: "1px solid #f0f0f0",
        }}
        styles={{ body: { padding: "12px 24px" } }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Space>
            <RobotOutlined style={{ fontSize: 20, color: "#1677ff" }} />
            <span style={{ fontSize: 16, fontWeight: 600 }}>个人助手</span>
          </Space>
          <Space>
            <Button
              icon={<DatabaseOutlined />}
              onClick={() => setMemoryModalVisible(true)}
            >
              记忆管理
            </Button>
            <Button
              icon={<SettingOutlined />}
              onClick={() => setSettingsModalVisible(true)}
            >
              设置
            </Button>
          </Space>
        </div>
      </Card>

      {/* 主体内容 */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* 左侧对话列表 */}
        <div
          style={{
            width: 280,
            borderRight: "1px solid #f0f0f0",
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#fff",
          }}
        >
          <div style={{ padding: 16 }}>
            <Button type="primary" block onClick={handleNewConversation}>
              新建对话
            </Button>
          </div>
          <Conversations
            items={conversations.map((conv) => ({
              key: conv.id,
              label: (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    width: '100%',
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {conv.title}
                  </span>
                  {conversations.length > 1 && (
                    <Button
                      type="text"
                      size="small"
                      icon={<DeleteOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteConversation(conv.id);
                      }}
                      style={{
                        padding: '0 4px',
                        height: '20px',
                        minWidth: '20px',
                      }}
                    />
                  )}
                </div>
              ),
            }))}
            activeKey={activeConversationId}
            onActiveChange={handleConversationChange}
            style={{ flex: 1, overflowY: "auto" }}
          />
        </div>

        {/* 右侧聊天区域 */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#fff",
          }}
        >
          {/* 消息列表 */}
          <div style={{ flex: 1, overflowY: "auto", padding: "24px" }}>
            {activeConversation?.messages.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  marginTop: 100,
                  color: "#999",
                }}
              >
                <RobotOutlined style={{ fontSize: 64, marginBottom: 16 }} />
                <p>开始你的对话吧</p>
              </div>
            ) : (
              <>
                <Bubble.List
                  key="historical-messages"
                  items={
                    activeConversation?.messages.map((msg) => {
                      const item: any = {
                        key: msg.id,
                        role: msg.role,
                        placement: msg.role === "user" ? "end" : "start",
                        avatar:
                          msg.role === "user" ? (
                            <UserOutlined />
                          ) : (
                            <RobotOutlined />
                          ),
                      };

                      // 如果是助手消息
                      if (msg.role === "assistant") {
                        // 使用 Think 组件展示思考过程
                        if (msg.thinking) {
                          item.content = (
                            <>
                              <Think title="思考过程">{msg.thinking}</Think>
                              {msg.content}
                            </>
                          );
                        } else {
                          item.content = msg.content;
                        }
                      } else {
                        item.content = msg.content;
                      }

                      return item;
                    }) || []
                  }
                  styles={{
                    bubble: {
                      maxWidth: 600,
                    },
                    list: {
                      justifyContent: 'center',
                    },
                  }}
                />
                {loading && (currentThinking || currentResponse) && (
                  <div style={{ marginTop: 16 }}>
                    <Bubble.List
                      key="streaming-message"
                      items={[
                        {
                          key: "streaming",
                          role: "assistant",
                          placement: "start",
                          content: (
                            <>
                              {currentThinking && (
                                <Think title="思考过程" loading={!currentResponse}>
                                  {currentThinking}
                                </Think>
                              )}
                              {currentResponse}
                            </>
                          ),
                          avatar: <RobotOutlined />,
                        },
                      ]}
                      styles={{
                        bubble: {
                          maxWidth: 600,
                        },
                        list: {
                          justifyContent: 'center',
                        },
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* 输入框 */}
          <div style={{ padding: "16px 24px", borderTop: "1px solid #f0f0f0" }}>
            <Sender
              ref={senderRef}
              placeholder="输入消息..."
              onSubmit={handleSend}
              onCancel={handleStop}
              // disabled={loading}
              loading={loading}
              allowSpeech={false}
              autoSize={true}
              style={{
                maxWidth: 800,
                margin: "0 auto",
              }}
            />
          </div>
        </div>
      </div>

      {/* 设置弹窗 */}
      <SettingsModal
        visible={settingsModalVisible}
        onClose={() => setSettingsModalVisible(false)}
      />

      {/* 记忆管理弹窗 */}
      <MemoryModal
        visible={memoryModalVisible}
        onClose={() => setMemoryModalVisible(false)}
      />

      {/* 删除对话确认对话框 */}
      <Modal
        title="确认删除"
        open={deleteConfirmVisible}
        onOk={confirmDeleteConversation}
        onCancel={cancelDeleteConversation}
        okText="删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <p>确定要删除这个对话吗？删除后将无法恢复。</p>
      </Modal>
      </div>
    </App>
  );
}
