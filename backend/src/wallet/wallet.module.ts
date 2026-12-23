import { Global, Module } from '@nestjs/common';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { WalletPolicyService } from './wallet-policy.service';
import { WalletExpiryService } from './wallet-expiry.service';

@Global()
@Module({
  controllers: [WalletController],
  providers: [WalletService, WalletPolicyService, WalletExpiryService],
  exports: [WalletService, WalletPolicyService, WalletExpiryService],
})
export class WalletModule {}
