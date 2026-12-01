import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { LowStockMailListener } from './low-stock-mail.listener';
import { MailService } from './mail.service';

@Module({
  imports: [UsersModule],
  providers: [MailService, LowStockMailListener],
  exports: [MailService],
})
export class MailModule {}
