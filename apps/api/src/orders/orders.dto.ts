import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsDate, IsIn, IsInt, Matches, IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Max, MaxLength, MinLength,
  Min, ValidateNested,
} from 'class-validator';

export class CartLineDto {
  @IsInt() itemId: number;
  @IsInt() @Min(1) @Max(999) quantity: number;
  @IsOptional() @IsString() variation?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) addons?: string[];
}

export class PointDto {
  @IsString() @MaxLength(250) line: string;
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
}

export class ContactPointDto extends PointDto {
  @IsString() @MaxLength(80) name: string;
  @IsString() @MaxLength(20) phone: string;
}

const METHODS = ['cod', 'wallet', 'esewa', 'khalti'] as const;

export class GoodsOrderInput {
  @IsInt() storeId: number;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => CartLineDto) items: CartLineDto[];
  @ValidateNested() @Type(() => PointDto) drop: PointDto;
  @IsIn(METHODS) paymentMethod: (typeof METHODS)[number];
  @IsOptional() @IsString() @MaxLength(40) couponCode?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100_000) tip?: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
  /** Services: when the provider should come. */
  @IsOptional() @Type(() => Date) @IsDate() scheduledFor?: Date;
  /** Pharmacy: uploaded prescription photo, needed when any item is prescription-only. */
  @IsOptional() @Matches(/^(\/uploads\/[\w.-]+|https:\/\/[^\s]+)$/, { message: 'Upload the prescription photo again' }) @MaxLength(500) prescriptionUrl?: string;
}

/** Quote takes the same body; payment method is optional there. */
export class GoodsQuoteInput extends GoodsOrderInput {
  @IsOptional() @IsIn(METHODS) declare paymentMethod: (typeof METHODS)[number];
}

export class ParcelOrderInput {
  @IsInt() categoryId: number;
  @IsNumber() @Min(0.1) @Max(500) weightKg: number;
  @ValidateNested() @Type(() => ContactPointDto) sender: ContactPointDto;
  @ValidateNested() @Type(() => ContactPointDto) receiver: ContactPointDto;
  @IsIn(['sender', 'receiver']) payer: 'sender' | 'receiver';
  @IsIn(METHODS) paymentMethod: (typeof METHODS)[number];
  @IsOptional() @IsInt() @Min(0) @Max(100_000) tip?: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

export class ParcelQuoteInput extends ParcelOrderInput {
  @IsOptional() @IsIn(METHODS) declare paymentMethod: (typeof METHODS)[number];
  @IsOptional() @IsIn(['sender', 'receiver']) declare payer: 'sender' | 'receiver';
}

export class ItemReviewInput {
  @IsInt() itemId: number;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
}

export class ReviewInput {
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ItemReviewInput) items?: ItemReviewInput[];
  @IsOptional() @IsInt() @Min(1) @Max(5) storeRating?: number;
  @IsOptional() @IsInt() @Min(1) @Max(5) riderRating?: number;
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
}

export class MessageDto {
  @IsString() @MinLength(1) @MaxLength(1000) body: string;
}

export class ReasonDto {
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}

export class OtpDto {
  @IsString() @MaxLength(6) otp: string;
}
