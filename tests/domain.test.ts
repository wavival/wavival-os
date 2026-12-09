import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENUMS } from '@/lib/crm/domain';

const dir = path.join(process.cwd(), 'supabase', 'migrations');
const schema = readdirSync(dir)
  .sort()
  .map((file) => readFileSync(path.join(dir, file), 'utf8'))
  .join('\n');

/** The values of `create type crm.<name> as enum (...)`, in declared order. */
function enumValues(name: string): string[] {
  const match = new RegExp(`create type crm\\.${name} as enum \\(([^)]*)\\)`).exec(schema);
  if (!match) return [];
  return [...match[1]!.matchAll(/'([^']+)'/g)].map((value) => value[1]!);
}

describe('crm enums', () => {
  it.each(Object.entries(ENUMS))('%s has a label for each value, in order', (name, labels) => {
    expect(Object.keys(labels)).toEqual(enumValues(name));
  });

  it('labels every enum the schema declares', () => {
    const declared = [...schema.matchAll(/create type crm\.(\w+) as enum/g)].map((m) => m[1]!);
    expect(Object.keys(ENUMS).sort()).toEqual(declared.sort());
  });
});
