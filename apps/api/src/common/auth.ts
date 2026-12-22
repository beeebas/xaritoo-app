import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata,
  UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

export type Role = 'customer' | 'vendor' | 'rider' | 'admin';
export type AuthUser = { id: number; role: Role; phone: string | null };

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';
/** Route needs no login. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route needs one of these roles. Admin always passes. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets);
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

    if (token) {
      try {
        const payload = this.jwt.verify(token);
        req.user = { id: payload.sub, role: payload.role, phone: payload.phone } as AuthUser;
      } catch {
        if (!isPublic) throw new UnauthorizedException('Invalid or expired token');
      }
    }
    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException('Login required');

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles?.length && req.user.role !== 'admin' && !roles.includes(req.user.role)) {
      throw new ForbiddenException('Not allowed for your role');
    }
    return true;
  }
}
