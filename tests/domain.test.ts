import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENUMS } from '@/lib/crm/domain';

const dir = path.join(process.cwd(), 'supabase', 'migrations');
const schema = readdirSync(dir)
  .sort()
  .map((file) => readFileSync(path.join(dir, file), 'utf8'))
  .join('\n');

/** The enums the migrations leave in place, by their current name, with their values in order. */
function currentEnums(): Record<string, string[]> {
  const enums: Record<string, string[]> = {};
  const statements = [
    ...schema.matchAll(
      /create type crm\.(\w+) as enum \(([^)]*)\)|alter type crm\.(\w+) rename to (\w+)|drop type crm\.(\w+)/g,
    ),
  ];
  for (const [, created, values, from, to, dropped] of statements) {
    if (created) enums[created] = [...values!.matchAll(/'([^']+)'/g)].map((v) => v[1]!);
    else if (from) {
      enums[to!] = enums[from]!;
      delete enums[from];
    } else if (dropped) delete enums[dropped];
  }
  return enums;
}

describe('crm enums', () => {
  const declared = currentEnums();

  it.each(Object.entries(ENUMS))('%s has a label for each value, in order', (name, labels) => {
    expect(Object.keys(labels)).toEqual(declared[name]);
  });

  it('labels every enum the schema declares', () => {
    expect(Object.keys(ENUMS).sort()).toEqual(Object.keys(declared).sort());
  });
});
