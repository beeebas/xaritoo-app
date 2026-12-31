import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, MaxLength, MinLength } from 'class-validator';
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
class RegisterDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsEmail({}, { message: 'Enter a valid email' }) @MaxLength(120) email: string;
  @IsString() @MinLength(8, { message: 'Password needs at least 8 characters' }) @MaxLength(72) password: string;
}
class EmailLoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsEmail({}, { message: 'Enter a valid email' }) @MaxLength(120) email: string;
  @IsString() @MaxLength(72) password: string;
}
class ForgotDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsEmail({}, { message: 'Enter a valid email' }) @MaxLength(120) email: string;
}
class ResetDto {
  @IsString() @Length(64, 64, { message: 'This link is not complete. Open it from the email again.' }) token: string;
  @IsString() @MinLength(8, { message: 'Password needs at least 8 characters' }) @MaxLength(72) password: string;
}
class GoogleDto {
  @IsString() @MaxLength(4096) credential: string;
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

  @Get('config')
  config() {
    return this.auth.config();
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto.name, dto.email, dto.password);
  }

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('login')
  login(@Body() dto: EmailLoginDto) {
    return this.auth.loginEmail(dto.email, dto.password);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('google')
  google(@Body() dto: GoogleDto) {
    return this.auth.google(dto.credential);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/forgot')
  forgot(@Body() dto: ForgotDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('password/reset')
  reset(@Body() dto: ResetDto) {
    return this.auth.resetPassword(dto.token, dto.password);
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
