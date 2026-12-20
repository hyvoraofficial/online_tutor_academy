import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private static pool: Pool;
  private static adapter: PrismaPg;

  constructor() {
    if (!PrismaService.pool) {
      const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;
      const isRemote =
        dbUrl?.includes('supabase') ||
        dbUrl?.includes('aws') ||
        dbUrl?.includes('pooler');

      PrismaService.pool = new Pool({
        connectionString: dbUrl,
        ssl: isRemote
          ? {
              rejectUnauthorized:
                process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
              ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {}),
            }
          : undefined,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        keepAlive: true,
      });
      PrismaService.pool.on('error', (err) => {
        // Prevent unhandled errors from dropping idle pool clients
        console.warn('Prisma pg pool client notice:', err.message);
      });
      PrismaService.adapter = new PrismaPg(PrismaService.pool);
    }
    super({ adapter: PrismaService.adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    if (PrismaService.pool) {
      await PrismaService.pool.end().catch(() => undefined);
    }
  }
}
