import { Controller, Get, Post, Param, Query, Body, Req, Headers, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { MarketplaceService } from './marketplace.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Marketplace, Inventory, Checkout & Refunds')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller()
export class MarketplaceController {
  constructor(private readonly service: MarketplaceService) {}

  @Get('marketplace/categories')
  async categories(@Req() req: any) {
    return this.service.listCategories(req.tenant.id);
  }

  @Post('marketplace/categories')
  @RequirePermissions('courses:create')
  async createCategory(@Req() req: any, @Body() dto: any) {
    return this.service.createCategory(req.tenant.id, dto);
  }

  @Get('marketplace/products')
  async listProducts(@Req() req: any, @Query('category') categoryCode?: string, @Query('type') productType?: string, @Query('search') search?: string) {
    return this.service.listProducts(req.tenant.id, { categoryCode, productType, search });
  }

  @Post('marketplace/products')
  @RequirePermissions('courses:create')
  async createProduct(@Req() req: any, @Body() dto: any) {
    return this.service.createProduct(req.tenant.id, dto, req.user.id);
  }

  @Post('marketplace/products/:id/stock')
  @RequirePermissions('courses:create')
  async adjustStock(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { quantityDelta: number; notes?: string }) {
    return this.service.adjustStock(req.tenant.id, id, dto.quantityDelta, dto.notes || '', req.user.id);
  }

  @Post('marketplace/checkout')
  @ApiOperation({ summary: 'Atomic marketplace checkout (closed-loop WALLET or DIRECT_PAYMENT pending verification; requires Idempotency-Key)' })
  async checkout(
    @Req() req: any,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body()
    dto: {
      items: Array<{ productId: string; quantity: number }>;
      paymentMethod?: string;
      paymentReference?: string;
      paymentChannel?: string;
      notes?: string;
    },
  ) {
    return this.service.checkout(req.tenant.id, req.user.id, dto, idempotencyKey);
  }

  @Get('enrollments/me')
  async myEnrollments(@Req() req: any) {
    return this.service.listMyEnrollments(req.tenant.id, req.user.id);
  }

  @Get('enrollments/instructor')
  async instructorEnrollments(@Req() req: any) {
    return this.service.listTutorEnrollments(req.tenant.id, req.user.id, req.user.role);
  }

  @Get('orders/me')
  async myOrders(@Req() req: any) {
    return this.service.listOrders(req.tenant.id, req.user);
  }

  @Get('orders')
  @RequirePermissions('finance:manage')
  async allOrders(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.service.listOrders(req.tenant.id, req.user, studentId);
  }

  @Post('orders/:id/fulfill')
  @RequirePermissions('finance:manage')
  async fulfill(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.fulfillOrder(req.tenant.id, id, req.user.id);
  }

  @Post('orders/:id/verify-payment')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Verify direct self-payment (UPI / Bank Transfer / Cash) and enroll purchased courses' })
  async verifyPayment(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { notes?: string },
  ) {
    return this.service.verifyDirectPayment(req.tenant.id, id, req.user.id, dto?.notes);
  }

  @Post('orders/:id/refund-request')
  async requestRefund(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { amountMinor?: number; reason: string }) {
    return this.service.requestRefund(req.tenant.id, id, dto, req.user.id);
  }

  @Post('marketplace-refunds/:id/approve')
  @RequirePermissions('finance:manage')
  async approveRefund(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.approveRefund(req.tenant.id, id, req.user.id);
  }

  @Post('marketplace-refunds/:id/reject')
  @RequirePermissions('finance:manage')
  async rejectRefund(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { reason?: string }) {
    return this.service.rejectRefund(req.tenant.id, id, dto?.reason || '', req.user.id);
  }
}
