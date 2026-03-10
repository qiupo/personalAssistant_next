'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Select,
  Button,
  Space,
  message,
  Tabs,
  Typography,
  Divider,
} from 'antd';
import { SaveOutlined, RobotOutlined, ExperimentOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface ModelConfig {
  provider: string;
  model: string;
  apiKey: string;
}

export default function SettingsPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [availableModels, setAvailableModels] = useState<any>(null);
  const [serverConfig, setServerConfig] = useState<any>(null);

  // 加载可用模型列表
  useEffect(() => {
    const init = async () => {
      await fetchAvailableModels();
      await loadSavedConfig();
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAvailableModels = async () => {
    try {
      const response = await fetch('/api/models');
      const data = await response.json();

      if (data.success) {
        setAvailableModels(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch models:', error);
    }
  };

  const loadSavedConfig = async () => {
    // 从 localStorage 加载保存的配置
    const savedConfig = localStorage.getItem('modelConfig');
    if (savedConfig) {
      const config: ModelConfig = JSON.parse(savedConfig);
      form.setFieldsValue(config);
    } else {
      // 从服务器获取默认配置（环境变量）
      try {
        const response = await fetch('/api/config');
        const data = await response.json();

        if (data.success) {
          setServerConfig(data.data); // 保存服务器配置
          const defaultConfig = {
            provider: data.data.provider,
            model: data.data.model,
            // API Key 不预填充，让用户自己输入
          };
          form.setFieldsValue(defaultConfig);
          console.log('Loaded default config from server:', defaultConfig);
        }
      } catch (error) {
        console.error('Failed to load default config:', error);
        // 降级到硬编码的默认值
        form.setFieldsValue({
          provider: 'claude',
          model: 'claude-3-5-sonnet-20241022',
        });
      }
    }

    // 同时也获取服务器配置用于显示状态
    try {
      const response = await fetch('/api/config');
      const data = await response.json();
      if (data.success) {
        setServerConfig(data.data);
      }
    } catch (error) {
      console.error('Failed to load server config:', error);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      setLoading(true);

      // 保存到 localStorage
      localStorage.setItem('modelConfig', JSON.stringify(values));

      message.success('配置已保存');
    } catch (error) {
      console.error('Failed to save config:', error);
      message.error('保存失败');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    try {
      const values = await form.validateFields();

      setTesting(true);

      const response = await fetch('/api/models/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (data.success) {
        message.success('连接测试成功!');
      } else {
        message.error(`连接测试失败: ${data.error}`);
      }
    } catch (error) {
      console.error('Failed to test connection:', error);
      message.error('连接测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div style={{ padding: 24, backgroundColor: '#f0f2f5', minHeight: '100vh' }}>
      <div style={{ maxWidth: 800, margin: '0 auto' }}>
        <Card>
          <Space orientation="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <Title level={2}>
                <RobotOutlined /> 设置
              </Title>
              <Text type="secondary">
                配置你的 AI 模型和 API 密钥
              </Text>
            </div>

            <Divider />

            <Form
              form={form}
              layout="vertical"
              initialValues={{
                provider: 'claude',
                model: 'claude-3-5-sonnet-20241022',
              }}
            >
              <Form.Item
                label={
                  <span>
                    AI 提供商
                    {serverConfig?.configuredProviders && (
                      <span style={{ marginLeft: 8, fontSize: 12, color: '#52c41a' }}>
                        ✓ 环境变量已配置:
                        {serverConfig.configuredProviders.claude && ' Claude'}
                        {serverConfig.configuredProviders.openai && ' OpenAI'}
                      </span>
                    )}
                  </span>
                }
                name="provider"
                rules={[{ required: true, message: '请选择 AI 提供商' }]}
              >
                <Select
                  options={[
                    { label: 'Claude (Anthropic)', value: 'claude' },
                    { label: 'OpenAI', value: 'openai' },
                  ]}
                  onChange={() => {
                    // 重置模型选择
                    form.setFieldValue('model', undefined);
                  }}
                />
              </Form.Item>

              <Form.Item
                label="模型"
                name="model"
                rules={[{ required: true, message: '请选择模型' }]}
              >
                <Select
                  showSearch
                  placeholder="选择模型"
                  options={(() => {
                    const provider = form.getFieldValue('provider');
                    if (!availableModels || !provider) return [];

                    const models = availableModels[provider];
                    if (!models) return [];

                    return models.models.map((model: string) => ({
                      label: model,
                      value: model,
                    }));
                  })()}
                />
              </Form.Item>

              <Form.Item
                label="API 密钥"
                name="apiKey"
                rules={[{ required: true, message: '请输入 API 密钥' }]}
                extra="你的 API 密钥将只保存在浏览器本地存储中,不会上传到服务器"
              >
                <Input.Password
                  placeholder="输入你的 API 密钥"
                  autoComplete="off"
                />
              </Form.Item>

              <Form.Item>
                <Space>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={loading}
                    onClick={handleSave}
                  >
                    保存配置
                  </Button>
                  <Button
                    icon={<ExperimentOutlined />}
                    loading={testing}
                    onClick={handleTest}
                  >
                    测试连接
                  </Button>
                </Space>
              </Form.Item>
            </Form>

            <Divider />

            <div>
              <Title level={4}>关于 API 密钥</Title>
              <Tabs
                items={[
                  {
                    key: 'claude',
                    label: 'Claude API',
                    children: (
                      <div>
                        <p>
                          <strong>获取方式:</strong> 访问{' '}
                          <a
                            href="https://console.anthropic.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Anthropic Console
                          </a>
                        </p>
                        <p>
                          <strong>定价:</strong> 按 Token 计费,详见{' '}
                          <a
                            href="https://docs.anthropic.com/en/docs/about-claude/models"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            官方文档
                          </a>
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'openai',
                    label: 'OpenAI API',
                    children: (
                      <div>
                        <p>
                          <strong>获取方式:</strong> 访问{' '}
                          <a
                            href="https://platform.openai.com/api-keys"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            OpenAI Platform
                          </a>
                        </p>
                        <p>
                          <strong>定价:</strong> 按 Token 计费,详见{' '}
                          <a
                            href="https://openai.com/pricing"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            官方定价页面
                          </a>
                        </p>
                      </div>
                    ),
                  },
                ]}
              />
            </div>

            <div>
              <Title level={4}>环境变量配置 (可选)</Title>
              <Text type="secondary">
                你也可以通过环境变量配置 API 密钥。在项目根目录创建
                .env.local 文件,添加以下内容:
              </Text>
              <pre
                style={{
                  marginTop: 16,
                  padding: 16,
                  backgroundColor: '#f5f5f5',
                  borderRadius: 4,
                  overflow: 'auto',
                }}
              >
                {`# Anthropic Claude
ANTHROPIC_API_KEY=your_api_key_here

# OpenAI
OPENAI_API_KEY=your_api_key_here

# 默认模型
DEFAULT_MODEL_PROVIDER=claude
DEFAULT_MODEL_NAME=claude-3-5-sonnet-20241022`}
              </pre>
            </div>
          </Space>
        </Card>
      </div>
    </div>
  );
}
