import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type AssistantRequest = {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
};




export const assistantChat = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => z.object({ messages: z.array(z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.string().min(1).max(20000) })).min(1).max(60), temperature: z.number().min(0).max(2).optional(), maxTokens: z.number().int().min(1).max(2000).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { requireAuthenticatedUser } = await import('./migration-auth.server');
    const { json } = await import('./migration-response.server');

  await requireAuthenticatedUser();


  try {
    const openAiApiKey = process.env['OPENAI_API_KEY'];
    if (!openAiApiKey) {
      return json(500, { error: 'Missing OPENAI_API_KEY secret' });
    }

    const requestBody = data as AssistantRequest;

    if (!requestBody?.messages || !Array.isArray(requestBody.messages) || requestBody.messages.length === 0) {
      return json(400, { error: 'messages is required' });
    }

    const model = process.env['OPENAI_MODEL'] || 'gpt-4o-mini';
    const temperature = typeof requestBody.temperature === 'number' ? requestBody.temperature : 0.7;
    const maxTokens = typeof requestBody.maxTokens === 'number' ? requestBody.maxTokens : 220;

    const openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: requestBody.messages,
        temperature,
        max_tokens: maxTokens,
      }),
    });

    if (!openAiResponse.ok) {
      const errorText = await openAiResponse.text();
      return json(500, {
        error: 'OpenAI request failed',
        details: errorText,
      });
    }

    const completion = await openAiResponse.json();
    const reply = completion?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return json(500, { error: 'No reply generated' });
    }

    return json(200, { reply });
  } catch (error) {
    return json(500, {
      error: 'Unexpected error',
      details: error instanceof Error ? error.message : String(error),
    });
  }
  });
