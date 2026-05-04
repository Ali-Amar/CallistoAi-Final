import OpenAI from 'openai';
import { config } from '../../config/config.js';
import { logger } from '../../utils/logger.js';

/**
 * OpenAI client configured with OpenRouter
 */
export const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: config.openRouter.apiKey,
  defaultHeaders: {
    "HTTP-Referer": config.openRouter.siteUrl || "http://localhost:3000",
    "X-Title": config.openRouter.siteName || "CallistoAI",
  },
});

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Call OpenRouter LLM with messages
 */
export async function callLLM(
  messages: LLMMessage[],
  options?: {
    temperature?: number;
    maxTokens?: number;
    model?: string;
  }
): Promise<LLMResponse> {
  const modelToUse = options?.model || config.openRouter.model;
  
  logger.info('🤖 Calling LLM', {
    model: modelToUse,
    messageCount: messages.length,
    temperature: options?.temperature ?? 0.7,
    maxTokens: options?.maxTokens,
  });

  try {
    const startTime = Date.now();
    
    const completion = await openai.chat.completions.create({
      model: modelToUse,
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens,
    });

    const duration = Date.now() - startTime;
    const choice = completion.choices[0];
    
    if (!choice?.message) {
      logger.error('❌ No response from LLM');
      throw new Error('No response from LLM');
    }

    logger.info('✅ LLM Response received', {
      model: modelToUse,
      duration: `${duration}ms`,
      tokensUsed: completion.usage?.total_tokens,
      responseLength: choice.message.content?.length || 0,
    });
    
    logger.debug('LLM Response content:', { content: choice.message.content?.substring(0, 200) });

    return {
      content: choice.message.content || '',
      usage: completion.usage ? {
        promptTokens: completion.usage.prompt_tokens,
        completionTokens: completion.usage.completion_tokens,
        totalTokens: completion.usage.total_tokens,
      } : undefined,
    };
  } catch (error: any) {
    logger.error('❌ LLM call failed', {
      error: error.message,
      model: modelToUse,
      apiKey: config.openRouter.apiKey ? '***configured***' : 'MISSING',
    });
    throw error;
  }
}

/**
 * Stream LLM responses
 */
export async function* streamLLM(
  messages: LLMMessage[],
  options?: {
    temperature?: number;
    model?: string;
  }
): AsyncGenerator<string> {
  try {
    const stream = await openai.chat.completions.create({
      model: options?.model || config.openRouter.model,
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      temperature: options?.temperature ?? 0.7,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    logger.error('LLM streaming failed', error);
    throw error;
  }
}

/**
 * Simple completion helper
 */
export async function complete(prompt: string, systemPrompt?: string): Promise<string> {
  logger.info('📝 Complete function called', {
    promptLength: prompt.length,
    hasSystemPrompt: !!systemPrompt,
  });
  
  const messages: LLMMessage[] = [];
  
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
    logger.debug('System prompt:', systemPrompt.substring(0, 100) + '...');
  }
  
  messages.push({ role: 'user', content: prompt });
  logger.debug('User prompt:', prompt);
  
  const response = await callLLM(messages);
  
  logger.info('📤 Returning LLM response', {
    responseLength: response.content.length,
  });
  
  return response.content;
}
