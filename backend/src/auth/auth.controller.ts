import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('Authentication')
@ApiHeader({
  name: 'X-Academy-Subdomain',
  description: 'Academy subdomain tenant descriptor (e.g. demo)',
  required: true,
})
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setSessionCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ) {
    const isProduction = process.env.NODE_ENV === 'production';
    const sameSite = (process.env.COOKIE_SAMESITE as 'lax' | 'none' | 'strict') || (isProduction ? 'none' : 'lax');
    res.cookie('scholarb_access_token', accessToken, {
      httpOnly: true,
      secure: isProduction || sameSite === 'none',
      sameSite,
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: '/',
    });
    res.cookie('scholarb_refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProduction || sameSite === 'none',
      sameSite,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/api/v1/auth',
    });
  }

  private clearSessionCookies(res: Response) {
    const isProduction = process.env.NODE_ENV === 'production';
    const sameSite = (process.env.COOKIE_SAMESITE as 'lax' | 'none' | 'strict') || (isProduction ? 'none' : 'lax');
    res.clearCookie('scholarb_access_token', {
      httpOnly: true,
      secure: isProduction || sameSite === 'none',
      sameSite,
      path: '/',
    });
    res.clearCookie('scholarb_refresh_token', {
      httpOnly: true,
      secure: isProduction || sameSite === 'none',
      sameSite,
      path: '/api/v1/auth',
    });
  }

  private readCookie(req: any, name: string): string | undefined {
    const header = req?.headers?.cookie;
    if (!header || typeof header !== 'string') return undefined;
    for (const part of header.split(';')) {
      const [k, ...rest] = part.trim().split('=');
      if (k === name && rest.length > 0) {
        return decodeURIComponent(rest.join('='));
      }
    }
    return undefined;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Authenticate user credentials and fetch tokens' })
  async login(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: LoginDto,
  ) {
    const ip =
      req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const data = await this.authService.authenticate(
      req.tenant.id,
      dto,
      ip,
      userAgent,
    );
    this.setSessionCookies(
      res,
      data.tokens.accessToken,
      data.tokens.refreshToken,
    );
    return {
      success: true,
      data,
      message: 'Login session generated successfully.',
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rotate active JSON Web Access Token using Refresh Token',
  })
  async refresh(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: RefreshTokenDto,
  ) {
    const refreshToken =
      dto?.refreshToken || this.readCookie(req, 'scholarb_refresh_token');
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required.');
    }
    const data = await this.authService.refresh(refreshToken);
    this.setSessionCookies(res, data.accessToken, data.refreshToken);
    return {
      success: true,
      data,
      message: 'Access token rotated successfully.',
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Revoke active refresh tokens and terminate session',
  })
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.user.id);
    this.clearSessionCookies(res);
    return {
      success: true,
      message: 'Logged out successfully, refresh token revoked.',
    };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Request account recovery password reset token link',
  })
  async forgotPassword(@Req() req: any, @Body() dto: ForgotPasswordDto) {
    const data = await this.authService.forgotPassword(
      req.tenant.id,
      dto.email,
    );
    return {
      success: true,
      data,
      message: 'Recovery links generated successfully if account exists.',
    };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Reset account password credentials using reset token',
  })
  async resetPassword(@Req() req: any, @Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(req.tenant.id, dto);
    return {
      success: true,
      message: 'Password reset completed successfully.',
    };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Verify account email activation status' })
  async verifyEmail(@Req() req: any, @Body() dto: VerifyEmailDto) {
    const data = await this.authService.verifyEmail(req.tenant.id, dto.token);
    return data;
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Return authenticated user profile and active role' })
  async me(@Req() req: any) {
    return this.authService.getCurrentUser(
      req.user.id,
      req.user.academyId,
      req.user.role,
    );
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Change account password credentials' })
  async changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.id, dto);
  }
}
