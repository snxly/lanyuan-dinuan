const OpenAI = require('openai');
const { llm } = require('../config');
const paymentDetailModel = require('../models/paymentDetail');

const client = new OpenAI({
  apiKey: llm.apiKey,
  baseURL: llm.baseURL,
});

async function queryByNaturalLanguage(question) {
  const schema = paymentDetailModel.getSchemaDescription();

  const systemPrompt = `You are a SQL query generator for a heating payment system.
Given a user's natural language question, generate a MySQL SELECT query to answer it.

${schema}

Rules:
1. Return ONLY the SQL query, nothing else. No markdown, no explanation.
2. Only SELECT queries are allowed.
3. Use JOIN to connect payment_info with room_info (payment_info.room_id = room_info.id).
4. Use Chinese column aliases where helpful (e.g., '业主姓名' for customer_name).
5. Limit results to 100 rows unless user specifies otherwise.
6. For percentage questions, compute in SQL.
7. For "which buildings", group by building_number.
8. Use LIKE for fuzzy name matching.`;

  const response = await client.chat.completions.create({
    model: llm.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question },
    ],
    temperature: 0,
    max_tokens: 500,
  });

  const sql = response.choices[0].message.content.trim();
  return sql;
}

module.exports = { queryByNaturalLanguage, paymentDetailModel };
