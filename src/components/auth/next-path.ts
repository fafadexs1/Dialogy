export function safeNextPath(value: string | null | undefined): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/inbox';
}

export function withNext(href: string, next: string | null | undefined) {
  return next ? `${href}?next=${encodeURIComponent(safeNextPath(next))}` : href;
}
