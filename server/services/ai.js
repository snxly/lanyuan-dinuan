const axios = require('axios');
const { llm } = require('../config');
const paymentDetailModel = require('../models/paymentDetail');

async function queryByNaturalLanguage(question) {
  const schema = paymentDetailModel.getSchemaDescription();

  const systemPrompt = `You are a SQL query generator for a heating payment system.
Given a user's natural language question, generate a MySQL SELECT query to answer it.

${schema}

Rules:
1. Return ONLY the SQL query, nothing else. No markdown, no explanation.
2. Only SELECT queries are allowed.
3. Use JOIN to connect payment_info with room_info (payment_info.room_id = room_info.id).
4. Use Chinese column aliases where helpful.
5. Limit results to 100 rows unless user specifies otherwise.
6. building_number stores plain numbers like '3', not '3号楼'. Strip '号楼' from questions.
7. Compute percentages as: COUNT(DISTINCT p.room_id) * 100.0 / COUNT(DISTINCT r.id)`;

  const response = await axios.post(
    `${llm.baseURL}/messages`,
    {
      model: llm.model,
      system: systemPrompt,
      messages: [{ role: 'user', content: question }],
      temperature: 0,
      max_tokens: 800,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${llm.apiKey}`,
      },
      timeout: 30000,
    }
  );

  const textBlock = response.data.content.find(b => b.type === 'text');
  if (!textBlock) {
    throw new Error('No text in LLM response');
  }
  return textBlock.text.trim();
}

module.exports = { queryByNaturalLanguage, paymentDetailModel };
