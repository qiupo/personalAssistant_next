'use client';

import { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Progress, Typography, Empty, Spin } from 'antd';
import { Pie } from '@ant-design/plots';

const { Title } = Typography;

interface MemoryStats {
  total: number;
  byType: Record<string, number>;
  avgImportance: number;
  avgConfidence: number;
}

export default function MemoryVisualizer() {
  const [stats, setStats] = useState<MemoryStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/memory/stats');
      const data = await response.json();

      if (data.success) {
        setStats(data.data);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!stats) {
    return <Empty description="无法加载统计数据" />;
  }

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      fact: '事实',
      preference: '偏好',
      experience: '经历',
      decision: '决定',
    };
    return labels[type] || type;
  };

  // 准备饼图数据
  const pieData = Object.entries(stats.byType).map(([type, count]) => ({
    type: getTypeLabel(type),
    value: count,
  }));

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={6}>
          <Card>
            <Statistic title="总记忆数" value={stats.total} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="平均重要性"
              value={stats.avgImportance}
              precision={1}
              suffix="/ 10"
              valueStyle={{
                color: stats.avgImportance >= 7 ? '#cf1322' : stats.avgImportance >= 5 ? '#fa8c16' : '#3f8600',
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="平均置信度"
              value={stats.avgConfidence}
              precision={1}
              suffix="/ 10"
              valueStyle={{
                color: stats.avgConfidence >= 7 ? '#3f8600' : stats.avgConfidence >= 5 ? '#fa8c16' : '#cf1322',
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="记忆类型" value={Object.keys(stats.byType).length} suffix="种" />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={12}>
          <Card title="类型分布">
            {pieData.length > 0 ? (
              <Pie
                data={pieData}
                angleField="value"
                colorField="type"
                radius={0.8}
                label={{
                  type: 'outer',
                  content: '{name} {percentage}',
                }}
                height={300}
              />
            ) : (
              <Empty description="暂无数据" />
            )}
          </Card>
        </Col>

        <Col span={12}>
          <Card title="质量指标">
            <div style={{ marginBottom: 24 }}>
              <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span>平均重要性</span>
                <span>{stats.avgImportance.toFixed(1)} / 10</span>
              </div>
              <Progress
                percent={(stats.avgImportance / 10) * 100}
                strokeColor={
                  stats.avgImportance >= 7 ? '#cf1322' : stats.avgImportance >= 5 ? '#fa8c16' : '#3f8600'
                }
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span>平均置信度</span>
                <span>{stats.avgConfidence.toFixed(1)} / 10</span>
              </div>
              <Progress
                percent={(stats.avgConfidence / 10) * 100}
                strokeColor={
                  stats.avgConfidence >= 7 ? '#3f8600' : stats.avgConfidence >= 5 ? '#fa8c16' : '#cf1322'
                }
              />
            </div>

            <Title level={5} style={{ marginTop: 32 }}>
              各类型统计
            </Title>
            {Object.entries(stats.byType).map(([type, count]) => (
              <div key={type} style={{ marginBottom: 16 }}>
                <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{getTypeLabel(type)}</span>
                  <span>{count} 条</span>
                </div>
                <Progress
                  percent={(count / stats.total) * 100}
                  showInfo={false}
                  strokeColor={
                    type === 'fact'
                      ? '#1890ff'
                      : type === 'preference'
                      ? '#52c41a'
                      : type === 'experience'
                      ? '#fa8c16'
                      : '#722ed1'
                  }
                />
              </div>
            ))}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
