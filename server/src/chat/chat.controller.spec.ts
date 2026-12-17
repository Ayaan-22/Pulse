import { GroupEncryptionService } from './group-encryption.service';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { Test, TestingModule } from '@nestjs/testing';
import { ChatController } from './chat.controller';
import { GroupCallService } from './group-call.service';

describe('ChatController', () => {
  let controller: ChatController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [
        { provide: ChatService, useValue: {} },
        { provide: ChatGateway, useValue: {} },
        { provide: GroupEncryptionService, useValue: {} },
        { provide: GroupCallService, useValue: {} },
      ],
    }).compile();

    controller = module.get<ChatController>(ChatController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
