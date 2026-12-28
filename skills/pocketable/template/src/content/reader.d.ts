import type { Content } from './types';
export function refresh(
  content: Content,
  load: (url: string) => Promise<{ status: number; text: string; url: string }>,
  options?: { now?: number; pages?: number; only?: string | null },
): Promise<{ content: Content; changed: boolean; read: number; failed: number }>;
export function safeUrl(value: unknown, base?: string, schemes?: string[]): string | null;
export function idOf(text: string): string;
