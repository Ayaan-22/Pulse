import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, ConnectionStates } from 'mongoose';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly database: Connection) {}

  // Liveness is intentionally dependency-free. Render readiness checks below.
  @Get('live')
  live() {
    return { status: 'ok', uptime: process.uptime() };
  }

  @Get()
  check() {
    if (this.database.readyState !== ConnectionStates.connected)
      throw new ServiceUnavailableException('Database unavailable');
    return { status: 'ok', uptime: process.uptime() };
  }
}
