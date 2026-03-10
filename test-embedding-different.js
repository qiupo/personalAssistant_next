#!/usr/bin/env node

/**
 * 测试不同的 embedding 模型
 */

const fetch = require('node-fetch');

const API_KEY = process.env.OPENAI_API_KEY || 'sk-lm-KZyECifb:hUG6RT0GmjPcOgJXASv2';
const BASE_URL = process.env.OPENAI_API_BASE_URL || 'http://192.168.123.229:1234/v1';

const MODELS_TO_TEST = [
  'qwen3-embedding-0.6b-mxl',
  'qwen3-embedding-0.6b-mxfp8',
  'text-embedding-nomic-embed-text-v1.5',
];

async function testModel(modelName) {
  const url = `${BASE_URL}/embeddings`;

  console.log(`\n🧪 Testing model: ${modelName}`);
  console.log('='.repeat(60));

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: modelName,
        input: '测试',
        encoding_format: 'float',
      }),
    });

    const elapsed = response.headers.get('x-response-time') || '?';

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Failed (${response.status}):`);
      console.error(errorText.substring(0, 200));
      return false;
    }

    const data = await response.json();

    if (data.data && data.data.length > 0) {
      const embedding = data.data[0].embedding;
      console.log(`✅ Success!`);
      console.log(`   Dimensions: ${embedding.length}`);
      console.log(`   Sample: [${embedding.slice(0, 3).map(v => v.toFixed(4)).join(', ')}...]`);
      console.log(`   Time: ${elapsed}ms`);
      return true;
    }

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    return false;
  }

  return false;
}

async function testAllModels() {
  console.log('🔍 Testing all available embedding models...');
  console.log('URL:', BASE_URL);

  let successCount = 0;
  let workingModel = null;

  for (const model of MODELS_TO_TEST) {
    const success = await testModel(model);
    if (success) {
      successCount++;
      workingModel = model;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('📊 Summary:');
  console.log(`   Tested: ${MODELS_TO_TEST.length} models`);
  console.log(`   Working: ${successCount} models`);

  if (workingModel) {
    console.log(`\n✅ Recommended configuration:`);
    console.log(`   EMBEDDING_MODEL=${workingModel}`);
  } else {
    console.log(`\n❌ No embedding models are working!`);
    console.log(`\n💡 Possible issues:`);
    console.log(`   1. Models need to be "started" in LM Studio`);
    console.log(`   2. Check LM Studio settings for embedding API`);
    console.log(`   3. Try using a chat model for embeddings (not recommended)`);
  }
}

testAllModels();
