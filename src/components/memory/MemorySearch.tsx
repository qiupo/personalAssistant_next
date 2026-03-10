'use client';

import { useState } from 'react';
import { Input, Button, List, Tag, Space, Alert, Spin, Empty, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface SearchResult {
  memory: {
    id: number;
    type: string;
    content: string;
    importance: number;
    confidence: number;
  };
  score: number;
  matchType: 'vector' | 'keyword' | 'hybrid';
}

interface MemorySearchProps {
  onClose?: () => void;
}

const MEMORY_TYPE_LABELS: Record<string, string> = {
  fact: '事实',
  preference: '偏好',
  experience: '经历',
  decision: '决定',
};

const MATCH_TYPE_LABELS: Record<string, { text: string; color: string }> = {
  vector: { text: '向量', color: 'blue' },
  keyword: { text: '关键词', color: 'green' },
  hybrid: { text: '混合', color: 'purple' },
};

export default function MemorySearch({ onClose }: MemorySearchProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    if (!query.trim()) {
      setError('请输入搜索关键词');
      return;
    }

    setSearching(true);
    setError('');
    setResults([]);

    try {
      const response = await fetch('/api/memory/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      });

      const data = await response.json();

      if (data.success) {
        setResults(data.data);
      } else {
        setError(data.error || '搜索失败');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('搜索失败，请检查网络连接');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      <Space.Compact style={{ width: '100%', marginBottom: 16 }}>
        <Input
          size="large"
          placeholder="输入搜索关键词..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onPressEnter={handleSearch}
        />
        <Button
          type="primary"
          size="large"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          loading={searching}
        >
          搜索
        </Button>
      </Space.Compact>

      {error && (
        <Alert
          message={error}
          type="error"
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 16 }}
        />
      )}

      {searching ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      ) : results.length > 0 ? (
        <List
          dataSource={results}
          renderItem={(item) => (
            <List.Item
              key={item.memory.id}
              style={{
                padding: 16,
                backgroundColor: '#fafafa',
                borderRadius: 8,
                marginBottom: 8,
              }}
            >
              <List.Item.Meta
                title={
                  <Space>
                    <Tag color={MATCH_TYPE_LABELS[item.matchType].color}>
                      {MATCH_TYPE_LABELS[item.matchType].text}
                    </Tag>
                    <Tag>{MEMORY_TYPE_LABELS[item.memory.type] || item.memory.type}</Tag>
                    <Text type="secondary">相似度: {(item.score * 100).toFixed(1)}%</Text>
                  </Space>
                }
                description={
                  <div>
                    <Text>{item.memory.content}</Text>
                    <div style={{ marginTop: 8 }}>
                      <Space>
                        <Text type="secondary">
                          重要性: {item.memory.importance}/10
                        </Text>
                        <Text type="secondary">
                          置信度: {item.memory.confidence}/10
                        </Text>
                      </Space>
                    </div>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      ) : !searching && query ? (
        <Empty description="未找到相关记忆" />
      ) : (
        <Empty description="输入关键词开始搜索" />
      )}
    </div>
  );
}
