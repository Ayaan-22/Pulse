import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EncryptionService } from './encryption.service';
import { KeyExchangeService } from './key-exchange.service';
import { EncryptionController } from './encryption.controller';
import { User, UserSchema } from '../users/schemas/user.schema';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
  ],
  controllers: [EncryptionController],
  providers: [EncryptionService, KeyExchangeService],
  exports: [EncryptionService, KeyExchangeService],
})
export class EncryptionModule {}
