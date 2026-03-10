#!/usr/bin/env node

/**
 * 直接测试 Embedding API
 * 运行: node test-embedding.js
 */

const fetch = require('node-fetch');

const API_KEY = process.env.OPENAI_API_KEY || 'sk-lm-KZyECifb:hUG6RT0GmjPcOgJXASv2';
const BASE_URL = process.env.OPENAI_API_BASE_URL || 'http://192.168.123.229:1234/v1';
const MODEL = process.env.EMBEDDING_MODEL || 'qwen3-embedding-0.6b-mxl';

async function testEmbedding() {
  const url = `${BASE_URL}/embeddings`;

  console.log('🔍 Testing Embedding API');
  console.log('================================');
  console.log('URL:', url);
  console.log('Model:', MODEL);
  console.log('API Key:', API_KEY.substring(0, 15) + '...');
  console.log('');

  try {
    const startTime = Date.now();

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        input: '测试文本',
        encoding_format: 'float',
      }),
    });

    const elapsed = Date.now() - startTime;
    console.log(`⏱️  Response time: ${elapsed}ms`);
    console.log('📊 Status:', response.status);
    console.log('');

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Error Response:');
      console.error(errorText);
      console.log('');
      console.log('💡 Troubleshooting:');
      console.log('   1. Check if the model is loaded: lms list');
      console.log('   2. Load the model: lms load qwen3-embedding-0.6b-mxl');
      console.log('   3. Check OPENAI_API_KEY and OPENAI_API_BASE_URL');
      process.exit(1);
    }

    const data = await response.json();

    console.log('✅ Success!');
    console.log('');

    // 显示响应结构
    console.log('📦 Response Structure:');
    console.log('   Keys:', Object.keys(data));
    console.log('');

    // 检查是否有 embedding 数据
    if (data.data && data.data.length > 0) {
      const embedding = data.data[0].embedding;
      console.log('🎯 Embedding Generated!');
      console.log('   Dimensions:', embedding.length);
      console.log('   Sample values (first 5):', embedding.slice(0, 5).map(v => v.toFixed(6)));
      console.log('   Min:', Math.min(...embedding).toFixed(6));
      console.log('   Max:', Math.max(...embedding).toFixed(6));
      console.log('   Mean:', (embedding.reduce((a, b) => a + b, 0) / embedding.length).toFixed(6));
      console.log('');
      console.log('✅ Embedding API is working correctly!');
    } else {
      console.log('⚠️  Response format unexpected:');
      console.log(JSON.stringify(data, null, 2));
    }

  } catch (error) {
    console.error('❌ Request Failed:');
    console.error(error.message);
    console.log('');
    console.log('💡 Possible issues:');
    console.log('   - Network connection failed');
    console.log('   - Invalid URL:', BASE_URL);
    console.log('   - Firewall blocking the request');
    process.exit(1);
  }
}

testEmbedding();
