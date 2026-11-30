import Link from 'next/link';
import { BRAND } from '@/brand';
import { cn } from '@/lib/cn';

/** The two-circle mark and the wordmark. */
/** `meet`: the two circles drift together once on load (the landing page). */
export function Logo({ href = '/', className, meet }: { href?: string; className?: string; meet?: boolean }) {
  return (
    <Link href={href} className={cn('inline-flex min-h-11 items-center gap-2 rounded-full font-display text-xl font-bold tracking-[-0.02em]', className)}>
      <span className={cn('logo-mark', meet && 'logo-mark-meet')} aria-hidden />
      {BRAND.name}
    </Link>
  );
}
