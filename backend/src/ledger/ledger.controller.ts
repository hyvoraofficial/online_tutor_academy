import { Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { LedgerService } from './ledger.service';
import { ReconciliationService } from './reconciliation.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { serializeBigInt } from '../common/utils/money.util';

@ApiTags('Operational Ledger & Reconciliation')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('finance')
export class LedgerController {
  constructor(
    private readonly ledgerService: LedgerService,
    private readonly reconciliationService: ReconciliationService,
  ) {}

  @Get('ledger')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'List immutable double-entry ledger journal transactions' })
  async listLedger(
    @Req() req: any,
    @Query('transactionType') transactionType?: string,
    @Query('limit') limit?: string,
  ) {
    const rows = await this.ledgerService.listJournals(req.tenant.id, {
      transactionType,
      limit: limit ? Number(limit) : 50,
    });
    return serializeBigInt(rows);
  }

  @Get('reconciliation')
  @RequirePermissions('finance:manage')
  async listReconciliations(@Req() req: any) {
    return serializeBigInt(await this.reconciliationService.listReconciliations(req.tenant.id));
  }

  @Post('reconciliation/run')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Execute independent full financial ledger reconciliation' })
  async runReconciliation(@Req() req: any) {
    return this.reconciliationService.runReconciliation(req.tenant.id, req.user.id);
  }
}
