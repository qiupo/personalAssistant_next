'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  message,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Tag,
  Statistic,
  Row,
  Col,
  Typography,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import MemorySearch from '@/components/memory/MemorySearch';
import MemoryVisualizer from '@/components/memory/MemoryVisualizer';

const { Title, Text } = Typography;

interface Memory {
  id: number;
  type: string;
  content: string;
  importance: number;
  confidence: number;
  accessCount: number;
  createdAt: string;
  updatedAt: string;
}

interface MemoryStats {
  total: number;
  byType: Record<string, number>;
  avgImportance: number;
  avgConfidence: number;
}

const MEMORY_TYPE_COLORS: Record<string, string> = {
  fact: 'blue',
  preference: 'green',
  experience: 'orange',
  decision: 'purple',
};

const MEMORY_TYPE_LABELS: Record<string, string> = {
  fact: '事实',
  preference: '偏好',
  experience: '经历',
  decision: '决定',
};

export default function MemoryPage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [stats, setStats] = useState<MemoryStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [visualizerVisible, setVisualizerVisible] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchMemories();
    fetchStats();
  }, []);

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/memory/list');
      const data = await response.json();

      if (data.success) {
        setMemories(data.data);
      } else {
        message.error('获取记忆列表失败');
      }
    } catch (error) {
      console.error('Error fetching memories:', error);
      message.error('获取记忆列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/memory/stats');
      const data = await response.json();

      if (data.success) {
        setStats(data.data);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleAdd = () => {
    setEditingMemory(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (memory: Memory) => {
    setEditingMemory(memory);
    form.setFieldsValue({
      type: memory.type,
      content: memory.content,
      importance: memory.importance,
      confidence: memory.confidence,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: number) => {
    try {
      const response = await fetch(`/api/memory/delete?id=${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        message.success('删除成功');
        fetchMemories();
        fetchStats();
      } else {
        message.error(`删除失败: ${data.error}`);
      }
    } catch (error) {
      console.error('Error deleting memory:', error);
      message.error('删除失败');
    }
  };

  const handleModalOk = async () => {
    try {
      const values = await form.validateFields();

      const url = editingMemory ? '/api/memory/update' : '/api/memory/add';
      const method = editingMemory ? 'PUT' : 'POST';
      const body = editingMemory
        ? { ...values, id: editingMemory.id }
        : values;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (data.success) {
        message.success(editingMemory ? '更新成功' : '添加成功');
        setModalVisible(false);
        fetchMemories();
        fetchStats();
      } else {
        message.error(`${editingMemory ? '更新' : '添加'}失败: ${data.error}`);
      }
    } catch (error) {
      console.error('Error saving memory:', error);
      message.error('保存失败');
    }
  };

  const columns = [
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: string) => (
        <Tag color={MEMORY_TYPE_COLORS[type]}>{MEMORY_TYPE_LABELS[type] || type}</Tag>
      ),
    },
    {
      title: '内容',
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
    },
    {
      title: '重要性',
      dataIndex: 'importance',
      key: 'importance',
      width: 100,
      render: (importance: number) => {
        const color = importance >= 8 ? 'red' : importance >= 5 ? 'orange' : 'green';
        return <Tag color={color}>{importance}</Tag>;
      },
    },
    {
      title: '置信度',
      dataIndex: 'confidence',
      key: 'confidence',
      width: 100,
      render: (confidence: number) => {
        const color = confidence >= 8 ? 'green' : confidence >= 5 ? 'orange' : 'red';
        return <Tag color={color}>{confidence}</Tag>;
      },
    },
    {
      title: '访问次数',
      dataIndex: 'accessCount',
      key: 'accessCount',
      width: 100,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (date: string) => new Date(date).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_: any, record: Memory) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description="确定要删除这条记忆吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, backgroundColor: '#f0f2f5', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <Card>
          <Title level={2}>记忆管理</Title>
          <Text type="secondary">管理和查看 AI 助手的学习记忆</Text>

          <Row gutter={16} style={{ marginTop: 24 }}>
            <Col span={6}>
              <Statistic
                title="总记忆数"
                value={stats?.total || 0}
                prefix={<BarChartOutlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="平均重要性"
                value={stats?.avgImportance || 0}
                precision={1}
                suffix="/ 10"
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="平均置信度"
                value={stats?.avgConfidence || 0}
                precision={1}
                suffix="/ 10"
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="类型分布"
                value={Object.keys(stats?.byType || {}).length}
                suffix="种"
              />
            </Col>
          </Row>

          <Space style={{ marginTop: 24, marginBottom: 16 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              添加记忆
            </Button>
            <Button icon={<SearchOutlined />} onClick={() => setSearchModalVisible(true)}>
              搜索记忆
            </Button>
            <Button icon={<BarChartOutlined />} onClick={() => setVisualizerVisible(true)}>
              可视化
            </Button>
            <Button icon={<ReloadOutlined />} onClick={fetchMemories}>
              刷新
            </Button>
          </Space>

          <Table
            columns={columns}
            dataSource={memories}
            rowKey="id"
            loading={loading}
            pagination={{
              pageSize: 20,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
          />
        </Card>
      </div>

      {/* 添加/编辑记忆模态框 */}
      <Modal
        title={editingMemory ? '编辑记忆' : '添加记忆'}
        open={modalVisible}
        onOk={handleModalOk}
        onCancel={() => setModalVisible(false)}
        width={600}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label="类型"
            name="type"
            rules={[{ required: true, message: '请选择记忆类型' }]}
          >
            <Select>
              <Select.Option value="fact">事实</Select.Option>
              <Select.Option value="preference">偏好</Select.Option>
              <Select.Option value="experience">经历</Select.Option>
              <Select.Option value="decision">决定</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="内容"
            name="content"
            rules={[{ required: true, message: '请输入记忆内容' }]}
          >
            <Input.TextArea rows={4} placeholder="输入记忆内容..." />
          </Form.Item>

          <Form.Item
            label="重要性"
            name="importance"
            rules={[{ required: true, message: '请输入重要性' }]}
            initialValue={5}
          >
            <InputNumber min={1} max={10} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="置信度"
            name="confidence"
            rules={[{ required: true, message: '请输入置信度' }]}
            initialValue={5}
          >
            <InputNumber min={1} max={10} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 搜索记忆模态框 */}
      <Modal
        title="搜索记忆"
        open={searchModalVisible}
        onCancel={() => setSearchModalVisible(false)}
        footer={null}
        width={800}
      >
        <MemorySearch onClose={() => setSearchModalVisible(false)} />
      </Modal>

      {/* 可视化模态框 */}
      <Modal
        title="记忆可视化"
        open={visualizerVisible}
        onCancel={() => setVisualizerVisible(false)}
        footer={null}
        width={1000}
      >
        <MemoryVisualizer />
      </Modal>
    </div>
  );
}
