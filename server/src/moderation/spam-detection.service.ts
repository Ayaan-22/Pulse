import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Message } from '../chat/schemas/message.schema';

@Injectable()
export class SpamDetectionService {
  // Common spam patterns
  private readonly spamPatterns = [
    /(?:https?:\/\/)?(?:www\.)?(?:bit\.ly|tinyurl|t\.co|goo\.gl|short\.link)/i,
    /(?:buy|sell|cheap|discount|offer|deal|limited time|act now|click here)/i,
    /(?:free money|make money|earn \$|get rich|work from home)/i,
    /(?:viagra|cialis|pills|pharmacy|medication)/i,
    /(?:casino|poker|bet|gamble|lottery)/i,
    /(?:nigerian prince|inheritance|lottery winner)/i,
  ];

  // Suspicious patterns
  private readonly suspiciousPatterns = [
    /(?:send me|give me|transfer|wire|paypal|venmo|cashapp)/i,
    /(?:password|account|login|verify|suspended|locked)/i,
    /(?:urgent|asap|immediately|right now)/i,
  ];

  constructor(
    @InjectModel(Message.name) private messageModel: Model<Message>,
  ) {}

  /**
   * Check if message content is spam
   */
  checkSpam(content: string): {
    isSpam: boolean;
    score: number;
    reasons: string[];
  } {
    let score = 0;
    const reasons: string[] = [];

    // Check against spam patterns
    for (const pattern of this.spamPatterns) {
      if (pattern.test(content)) {
        score += 3;
        reasons.push('Contains spam keywords');
        break;
      }
    }

    // Check against suspicious patterns
    for (const pattern of this.suspiciousPatterns) {
      if (pattern.test(content)) {
        score += 1;
        reasons.push('Contains suspicious keywords');
      }
    }

    // Check for excessive links
    const linkCount = (content.match(/https?:\/\//gi) || []).length;
    if (linkCount > 2) {
      score += 2;
      reasons.push('Excessive links');
    }

    // Check for excessive capitalization
    const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length;
    if (capsRatio > 0.5 && content.length > 10) {
      score += 1;
      reasons.push('Excessive capitalization');
    }

    // Check for repeated characters
    if (/(.)\1{4,}/.test(content)) {
      score += 1;
      reasons.push('Repeated characters');
    }

    return {
      isSpam: score >= 5,
      score,
      reasons: [...new Set(reasons)], // Remove duplicates
    };
  }

  /**
   * Check user's message rate (messages per minute)
   */
  async checkMessageRate(
    userId: string,
    timeWindowMinutes: number = 1,
  ): Promise<{
    isExceeding: boolean;
    messageCount: number;
    limit: number;
  }> {
    const timeWindow = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
    const messageCount = await this.messageModel.countDocuments({
      senderId: new Types.ObjectId(userId),
      createdAt: { $gte: timeWindow },
    });

    const limit = timeWindowMinutes === 1 ? 10 : timeWindowMinutes * 10; // 10 msg/min

    return {
      isExceeding: messageCount >= limit,
      messageCount,
      limit,
    };
  }

  /**
   * Check for duplicate messages (spam indicator)
   */
  async checkDuplicateMessages(
    userId: string,
    content: string,
    timeWindowMinutes: number = 5,
  ): Promise<{ isDuplicate: boolean; count: number }> {
    const timeWindow = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
    const count = await this.messageModel.countDocuments({
      senderId: new Types.ObjectId(userId),
      content: content.trim(),
      createdAt: { $gte: timeWindow },
    });

    return {
      isDuplicate: count > 1,
      count,
    };
  }

  /**
   * Calculate spam score for a user based on their recent activity
   */
  async calculateUserSpamScore(userId: string): Promise<number> {
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentMessages = await this.messageModel
      .find({
        senderId: new Types.ObjectId(userId),
        createdAt: { $gte: last24Hours },
      })
      .limit(100)
      .exec();

    let spamCount = 0;
    let totalScore = 0;

    for (const message of recentMessages) {
      const spamCheck = this.checkSpam(message.content);
      totalScore += spamCheck.score;
      if (spamCheck.isSpam) {
        spamCount++;
      }
    }

    // Penalty for high spam message ratio
    const spamRatio =
      recentMessages.length > 0 ? spamCount / recentMessages.length : 0;
    if (spamRatio > 0.3) {
      totalScore += 10; // High penalty for users with >30% spam messages
    }

    return Math.min(totalScore, 100); // Cap at 100
  }
}
