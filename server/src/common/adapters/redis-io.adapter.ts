import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server, ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  private clients: Redis[] = [];

  async connectToRedis(url: string): Promise<void> {
    const pubClient = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      retryStrategy: (attempt) => Math.min(attempt * 200, 2000),
    });

    pubClient.on('error', () => {
      // Handled below; an unhandled error event would crash the process.
    });

    const subClient = pubClient.duplicate();
    subClient.on('error', () => {});
    try {
      await pubClient.connect();
      await pubClient.ping();
      await subClient.connect();
      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.clients = [pubClient, subClient];
    } catch {
      pubClient.disconnect();
      subClient.disconnect();
      throw new Error(
        'Cannot connect to the configured Socket.IO Redis server',
      );
    }
  }

  dispose(): Promise<void> {
    for (const client of this.clients) client.disconnect();
    return Promise.resolve();
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server: Server = super.createIOServer(port, options) as Server;
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}
