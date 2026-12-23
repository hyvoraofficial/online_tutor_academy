import { Controller, Get, Post, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Tutoring Packages, Credits & Invoices')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('packages')
export class PackagesController {
  constructor(private readonly service: PackagesService) {}

  @Get()
  @RequirePermissions('packages:read')
  async list(@Req() req: any) {
    return this.service.listPackages(req.tenant.id);
  }

  @Post()
  @RequirePermissions('fees:manage')
  async create(@Req() req: any, @Body() dto: any) {
    return this.service.createPackage(req.tenant.id, dto);
  }

  @Get('student-packages')
  @RequirePermissions('packages:read')
  async listStudentPackages(@Req() req: any, @Query('studentId') studentId?: string, @Query('status') status?: string) {
    return this.service.listStudentPackages(req.tenant.id, { studentId, status }, req.user);
  }

  @Post('enroll')
  @RequirePermissions('fees:manage')
  @ApiOperation({ summary: 'Purchase package → StudentPackage + CreditAccount + PURCHASE ledger + Invoice' })
  async enroll(@Req() req: any, @Body() dto: any) {
    return this.service.enrollStudentPackage(req.tenant.id, dto, req.user.id);
  }

  @Get('credit-accounts/:id/ledger')
  @RequirePermissions('fees:manage')
  async ledger(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getCreditLedger(req.tenant.id, id);
  }

  @Post('credit-accounts/:id/adjust')
  @RequirePermissions('fees:manage')
  async adjust(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.adjustCredits(req.tenant.id, id, dto, req.user.id);
  }

  @Get('invoices')
  @RequirePermissions('payments:read')
  async listInvoices(@Req() req: any, @Query('studentId') studentId?: string, @Query('status') status?: string) {
    return this.service.listInvoices(req.tenant.id, { studentId, status }, req.user);
  }

  @Post('invoices/:id/payments')
  @RequirePermissions('fees:manage')
  async payInvoice(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.recordInvoicePayment(req.tenant.id, id, dto, req.user.id);
  }

  @Post('invoices/:id/refunds')
  @RequirePermissions('fees:manage')
  async refund(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.requestRefund(req.tenant.id, id, dto, req.user.id);
  }
}
