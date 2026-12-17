import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Public } from '../common/auth';
import { AuthService } from './auth.service';

class RequestOtpDto {
  @IsString() @MaxLength(20) phone: string;
}
class VerifyOtpDto {
  @IsString() @MaxLength(20) phone: string;
  @IsString() @Length(4, 6) code: string;
  @IsOptional() @IsString() @MaxLength(80) name?: string;
}
class RefreshDto {
  @IsString() refreshToken: string;
}

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Sends a 6-digit login code by SMS. Limited per client IP (OTP_RATE_PER_MIN) and per phone (5 per 15 minutes). */
  @Throttle({ default: { limit: Number(process.env.OTP_RATE_PER_MIN ?? 3), ttl: 60_000 } })
  @Post('otp/request')
  request(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto.phone);
  }

  @Throttle({ default: { limit: Number(process.env.OTP_RATE_PER_MIN ?? 3) * 3, ttl: 60_000 } })
  @Post('otp/verify')
  verify(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto.phone, dto.code, dto.name);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  logout(@Body() dto: RefreshDto) {
    return this.auth.logout(dto.refreshToken);
  }
}
