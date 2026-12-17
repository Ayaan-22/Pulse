import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class AiService {
  private openai: OpenAI;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    if (apiKey) {
      this.openai = new OpenAI({ apiKey });
    } else {
      console.warn(
        'AiService: OPENAI_API_KEY not found. AI features will be disabled.',
      );
    }
  }

  async generateSmartReplies(messages: string[]): Promise<string[]> {
    if (!this.openai) return [];
    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content:
              'Generate 3 short, helpful reply suggestions for the following conversation context.',
          },
          { role: 'user', content: messages.join('\n') },
        ],
      });
      const text = response.choices[0]?.message?.content || '';
      return text
        .split('\n')
        .map((t) => t.replace(/^\d+\.\s*/, '').trim())
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  async checkToxicity(
    text: string,
  ): Promise<{ toxic: boolean; score: number }> {
    if (!this.openai) return { toxic: false, score: 0 };
    try {
      const response = await this.openai.moderations.create({ input: text });
      const result = response.results[0];
      return {
        toxic: result.flagged,
        score: Object.values({ ...result.category_scores }).reduce(
          (a, b) => Math.max(a, b),
          0,
        ),
      };
    } catch {
      return { toxic: false, score: 0 };
    }
  }

  async summarizeChat(messages: string[]): Promise<string> {
    if (!this.openai) return 'Summary unavailable (AI disabled).';
    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content:
              'Summarize the following chat conversation into a concise paragraph.',
          },
          { role: 'user', content: messages.join('\n') },
        ],
      });
      return response.choices[0]?.message?.content || 'Summary unavailable.';
    } catch {
      return 'Summary failed.';
    }
  }
}
