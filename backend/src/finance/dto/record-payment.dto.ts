import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsUUID,
  IsNumber,
  IsPositive,
  IsString,
  IsIn,
  IsOptional,
  MaxLength,
} from 'class-validator';

export class RecordPaymentDto {
  @ApiProperty({
    example: 'fa111111-1111-1111-1111-111111111111',
    description: 'Fee Allocation UUID',
  })
  @IsUUID()
  @IsNotEmpty()
  feeAllocationId: string;

  @ApiProperty({
    example: 60000.0,
    description: 'Amount paid in cash or offline transfer',
  })
  @IsNumber()
  @IsPositive()
  @IsNotEmpty()
  amountPaid: number;

  @ApiProperty({
    example: 'cash',
    description: 'Payment mode: cash, cheque, bank_transfer, upi, card',
  })
  @IsString()
  @IsIn(['cash', 'cheque', 'bank_transfer', 'upi', 'card'])
  @IsNotEmpty()
  paymentMode: string;

  @ApiProperty({
    example: 'CHQ-4567-MATH',
    description: 'Cheque or bank transfer reference number',
    required: false,
  })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  referenceNo?: string;

  @ApiProperty({
    example: 'Received Tuition Term-1 installment fees in cash',
    required: false,
  })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  remarks?: string;
}
