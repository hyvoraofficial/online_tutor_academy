import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Production-safe minimal initializer.
 * NEVER creates synthetic students, sponsors, payments, orders, or demo credentials.
 * Creates only required institution shell, 3 portal roles, and initial admin account
 * using explicit env vars (INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD).
 */
async function main() {
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error('INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (>=12 chars) are required.');
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    let academy = await prisma.academy.findFirst({ where: { subdomain: 'scholarb' } });
    if (!academy) {
      academy = await prisma.academy.create({
        data: {
          name: 'ScholarB Academy',
          subdomain: 'scholarb',
          status: 'active',
          settings: {
            create: {
              primaryColor: '#ff006e',
              secondaryColor: '#323f44',
              currency: 'INR',
              timezone: 'Asia/Kolkata',
            },
          },
        },
      });
    }

    for (const r of [
      { code: 'ACADEMY_ADMIN', name: 'Administrator' },
      { code: 'TEACHER', name: 'Tutor / Instructor' },
      { code: 'STUDENT', name: 'Student' },
    ]) {
      const exists = await prisma.role.findFirst({ where: { academyId: academy.id, code: r.code } });
      if (!exists) {
        await prisma.role.create({ data: { academyId: academy.id, code: r.code, name: r.name, isSystem: true } });
      }
    }

    const adminRole = await prisma.role.findFirstOrThrow({ where: { academyId: academy.id, code: 'ACADEMY_ADMIN' } });
    const existingAdmin = await prisma.user.findFirst({ where: { academyId: academy.id, email } });
    if (!existingAdmin) {
      const hash = await bcrypt.hash(password, 12);
      const u = await prisma.user.create({
        data: {
          academyId: academy.id,
          email,
          passwordHash: hash,
          firstName: 'ScholarB',
          lastName: 'Director',
          status: 'active',
          isEmailVerified: true,
        },
      });
      await prisma.userRole.create({ data: { academyId: academy.id, userId: u.id, roleId: adminRole.id } });
      console.log(`Initialized production administrator: ${email}`);
    } else {
      console.log(`Administrator already exists: ${email}`);
    }
    console.log('Production initialization complete (0 synthetic records created).');
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
