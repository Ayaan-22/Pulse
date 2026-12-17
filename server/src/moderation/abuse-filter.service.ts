import { Injectable } from '@nestjs/common';

@Injectable()
export class AbuseFilterService {
  // Profanity filter (basic - in production, use a comprehensive library)
  private readonly profanityWords: string[] = [
    // Add your profanity list here or use an external library
  ];

  // Hate speech patterns (basic detection)
  private readonly hateSpeechPatterns = [
    /(?:kill|die|hate|destroy)\s+(?:yourself|urself|u)/i,
    /(?:you're|you are)\s+(?:stupid|idiot|moron|retard)/i,
  ];

  /**
   * Check if content contains profanity
   */
  containsProfanity(content: string): boolean {
    const lowerContent = content.toLowerCase();
    return this.profanityWords.some((word) => lowerContent.includes(word));
  }

  /**
   * Check if content contains hate speech
   */
  containsHateSpeech(content: string): { detected: boolean; severity: number } {
    let severity = 0;

    for (const pattern of this.hateSpeechPatterns) {
      if (pattern.test(content)) {
        severity += 2;
      }
    }

    return {
      detected: severity > 0,
      severity: Math.min(severity, 10),
    };
  }

  /**
   * Check for threats
   */
  containsThreats(content: string): boolean {
    const threatPatterns = [
      /(?:i will|i'll|going to)\s+(?:kill|hurt|harm|attack|beat)/i,
      /(?:threat|threatening|violence)/i,
    ];

    return threatPatterns.some((pattern) => pattern.test(content));
  }

  /**
   * Comprehensive abuse check
   */
  checkAbuse(content: string): {
    isAbusive: boolean;
    reasons: string[];
    severity: number;
  } {
    const reasons: string[] = [];
    let severity = 0;

    if (this.containsProfanity(content)) {
      reasons.push('Profanity detected');
      severity += 2;
    }

    const hateSpeech = this.containsHateSpeech(content);
    if (hateSpeech.detected) {
      reasons.push('Hate speech detected');
      severity += hateSpeech.severity;
    }

    if (this.containsThreats(content)) {
      reasons.push('Threats detected');
      severity += 5;
    }

    return {
      isAbusive: severity >= 3,
      reasons,
      severity: Math.min(severity, 10),
    };
  }

  /**
   * Sanitize content (remove or replace abusive content)
   */
  sanitizeContent(content: string): string {
    let sanitized = content;

    // Replace profanity with asterisks
    for (const word of this.profanityWords) {
      const regex = new RegExp(word, 'gi');
      sanitized = sanitized.replace(regex, '*'.repeat(word.length));
    }

    return sanitized;
  }
}
