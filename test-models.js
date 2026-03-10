#!/usr/bin/env node

/**
 * 测试列出可用模型
 */

const fetch = require('node-fetch');

const API_KEY = process.env.OPENAI_API_KEY || 'sk-lm-KZyECifb:hUG6RT0GmjPcOgJXASv2';
const BASE_URL = process.env.OPENAI_API_BASE_URL || 'http://192.168.123.229:1234/v1';

async function listModels() {
  try {
    console.log('🔍 Listing available models...');
    console.log('URL:', `${BASE_URL}/models`);
    console.log('');

    const response = await fetch(`${BASE_URL}/models`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
      },
    });

    console.log('Status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error:', errorText);
      return;
    }

    const data = await response.json();

    console.log('\n✅ Available Models:');
    console.log('==================');

    if (data.data && data.data.length > 0) {
      data.data.forEach((model, index) => {
        console.log(`${index + 1}. ID: ${model.id}`);
        console.log(`   Created: ${model.created}`);
        console.log(`   Owned by: ${model.owned_by}`);
        console.log('');
      });
    } else {
      console.log('No models found');
    }

  } catch (error) {
    console.error('Error:', error.message);
  }
}

listModels();
