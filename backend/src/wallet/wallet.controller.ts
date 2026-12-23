import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Req,
  Res,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { WalletService } from './wallet.service';
import { WalletExpiryService } from './wallet-expiry.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('ScholarB Closed-Loop Wallets')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('wallets')
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly expiryService: WalletExpiryService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Student: fetch own wallet balance, restrictions & funding lots' })
  async myWallet(@Req() req: any) {
    if (req.user.role !== 'STUDENT') {
      throw new ForbiddenException('Only students have a personal wallet.');
    }
    return this.walletService.getStudentWalletByUser(req.tenant.id, req.user.id);
  }

  @Get('me/transactions')
  async myTransactions(@Req() req: any, @Query('limit') limit?: string) {
    const wallet: any = await this.walletService.getStudentWalletByUser(req.tenant.id, req.user.id);
    return this.walletService.getWalletTransactions(req.tenant.id, wallet.id, Number(limit) || 100);
  }

  @Get('me/funding-sources')
  async myFundingSources(@Req() req: any) {
    const wallet: any = await this.walletService.getStudentWalletByUser(req.tenant.id, req.user.id);
    return wallet.fundingLots || [];
  }

  @Get('me/eligible-balance')
  async eligibleBalance(@Req() req: any, @Query('productId', ParseUUIDPipe) productId: string) {
    return this.walletService.getEligibleBalanceForProduct(req.tenant.id, req.user.id, productId);
  }

  @Get('admin/student/:studentId')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Admin: view student wallet detail and transactions' })
  async adminStudentWallet(@Req() req: any, @Param('studentId', ParseUUIDPipe) studentId: string) {
    const { wallet } = await this.walletService.ensureWalletForStudent(req.tenant.id, studentId);
    return {
      wallet: await this.walletService.getWalletDetail(req.tenant.id, wallet.id),
      transactions: await this.walletService.getWalletTransactions(req.tenant.id, wallet.id),
    };
  }

  @Get('admin/dashboard')
  @RequirePermissions('finance:manage')
  async adminDashboard(@Req() req: any) {
    return this.walletService.getWalletDashboardStats(req.tenant.id);
  }

  @Get()
  @RequirePermissions('finance:manage')
  async list(@Req() req: any, @Query('search') search?: string, @Query('status') status?: string) {
    return this.walletService.listWallets(req.tenant.id, search, status);
  }

  @Post('admin/backfill')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Idempotent wallet backfill for all existing students' })
  async backfill(@Req() req: any) {
    return this.walletService.backfillAllStudentWallets(req.tenant.id, 'INR', req.user.id);
  }

  @Post('admin/expire-due')
  @RequirePermissions('finance:manage')
  async expireDue(@Req() req: any) {
    const expired = await this.expiryService.expireDueLots(req.tenant.id, req.user.id);
    const holds = await this.expiryService.releaseExpiredHolds(req.tenant.id);
    return { ...expired, ...holds };
  }

  @Get(':id')
  @RequirePermissions('finance:manage')
  async getOne(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.walletService.getWalletDetail(req.tenant.id, id);
  }

  @Get(':id/transactions')
  @RequirePermissions('finance:manage')
  async transactions(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.walletService.getWalletTransactions(req.tenant.id, id);
  }

  @Get(':id/statement.csv')
  @RequirePermissions('finance:manage')
  async statementCsv(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const csv = await this.walletService.exportStatementCsv(req.tenant.id, id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="wallet-statement-${id.slice(0, 8)}.csv"`);
    res.send(csv);
  }

  @Post(':id/freeze')
  @RequirePermissions('finance:manage')
  async freeze(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { reason?: string }) {
    return this.walletService.setWalletStatus(req.tenant.id, id, 'FROZEN', dto?.reason || 'Frozen by administrator', req.user.id);
  }

  @Get('admin/approvals')
  @RequirePermissions('finance:manage')
  async approvals(@Req() req: any) {
    return this.walletService.listFinancialApprovals(req.tenant.id);
  }

  @Post('admin/approvals/:id/reject')
  @RequirePermissions('finance:manage')
  async rejectApproval(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { notes?: string }) {
    return this.walletService.rejectApproval(req.tenant.id, id, dto?.notes || '', req.user.id);
  }

  @Post(':id/adjustment-requests')
  @RequirePermissions('finance:manage')
  async requestAdjustment(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { amountMinor: number; notes: string },
  ) {
    return this.walletService.requestAdjustment(req.tenant.id, id, dto, req.user.id);
  }

  @Post(':id/unfreeze')
  @RequirePermissions('finance:manage')
  async unfreeze(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.walletService.setWalletStatus(req.tenant.id, id, 'ACTIVE', '', req.user.id);
  }
}
