import { getModelToken } from '@nestjs/mongoose';
import { ModerationService } from '../moderation/moderation.service';
import { UploadService } from '../upload/upload.service';
import { Test, TestingModule } from '@nestjs/testing';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  let service: ChatService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        ...[
          'Message',
          'Conversation',
          'ConversationPreference',
          'Call',
          'User',
        ].map((name) => ({
          provide: getModelToken(name),
          useValue: {},
        })),
        { provide: ModerationService, useValue: {} },
        { provide: UploadService, useValue: {} },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
