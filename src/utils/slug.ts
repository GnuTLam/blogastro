export function baseSlug(input: string, fallback = 'item'): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || fallback;
}

export function buildUniqueSlugMap(values: string[], fallback = 'item'): Map<string, string> {
  const map = new Map<string, string>();
  const taken = new Set<string>();
  const nextSuffix = new Map<string, number>();

  for (const value of values) {
    if (map.has(value)) continue;

    const base = baseSlug(value, fallback);
    let slug = base;

    if (taken.has(slug)) {
      let suffix = nextSuffix.get(base) ?? 2;
      while (taken.has(`${base}-${suffix}`)) suffix += 1;
      slug = `${base}-${suffix}`;
      nextSuffix.set(base, suffix + 1);
    } else {
      nextSuffix.set(base, 2);
    }

    map.set(value, slug);
    taken.add(slug);
  }

  return map;
}
