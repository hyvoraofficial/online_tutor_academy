import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(request: Request, response: Response, next: NextFunction): void {
    const { method, originalUrl, ip } = request;
    const rawUserAgent = request.get('user-agent') || '';
    const startTime = Date.now();

    // Strip query string values that may carry tokens/PII and prevent CRLF log injection
    const safeUrl = (originalUrl || '').split('?')[0].replace(/[\r\n]/g, '');
    const safeUserAgent = rawUserAgent.replace(/[\r\n]/g, '').slice(0, 200);

    response.on('finish', () => {
      const { statusCode } = response;
      const duration = Date.now() - startTime;

      this.logger.log(
        `[${method}] ${safeUrl} - Status: ${statusCode} - Time: ${duration}ms - IP: ${ip} - UA: ${safeUserAgent}`,
      );
    });

    next();
  }
}
