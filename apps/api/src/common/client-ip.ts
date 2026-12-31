import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';
import { BlockList, isIP } from 'net';

/** Cloudflare's published address ranges (cloudflare.com/ips). */
const cloudflare = new BlockList();
for (const r of [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18',
  '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
  '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
]) {
  const [net, bits] = r.split('/');
  cloudflare.addSubnet(net, Number(bits), net.includes(':') ? 'ipv6' : 'ipv4');
}

type Req = { ip?: string; headers: Record<string, string | string[] | undefined> };

/**
 * The visitor's own address. The app sits behind one proxy (Coolify's), which Express already
 * accounts for (`trust proxy` 1). When that proxy was reached through Cloudflare, the visitor is in
 * CF-Connecting-IP; the header is believed only from Cloudflare's own addresses, so it cannot be faked.
 */
export function clientIp(req: Req): string {
  const ip = (req.ip ?? '').replace(/^::ffff:/, '');
  const cf = req.headers['cf-connecting-ip'];
  const v = isIP(ip);
  if (typeof cf === 'string' && isIP(cf) && v && cloudflare.check(ip, v === 6 ? 'ipv6' : 'ipv4')) return cf;
  return ip;
}

/** Rate limits per visitor, and lets our own web server through when it shows the shared key. */
@Injectable()
export class VisitorThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    return clientIp(req as Req);
  }

  protected async shouldSkip(ctx: ExecutionContext): Promise<boolean> {
    const key = process.env.INTERNAL_API_KEY;
    const given = ctx.switchToHttp().getRequest<Req>()?.headers?.['x-internal-key'];
    if (!key || typeof given !== 'string') return false;
    const a = Buffer.from(key), b = Buffer.from(given);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
