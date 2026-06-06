#!/usr/bin/env bun
/**
 * Generate oh-my-opennewma.schema.json from the Zod config schema.
 *
 * Usage: bun run generate-schema
 *        or: bun run scripts/generate-schema.ts
 *
 * Output: oh-my-opennewma.schema.json (project root)
 */

import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { PluginConfigSchema } from '../src/config/schema';

const jsonSchema = zodToJsonSchema(PluginConfigSchema, {
  name: 'oh-my-opennewma',
  $refStrategy: 'none',
});

const output = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'oh-my-opennewma Plugin Configuration Schema',
  ...(typeof jsonSchema === 'object' ? jsonSchema : {}),
};

let outDir: string;
try {
  outDir = dirname(fileURLToPath(import.meta.url));
} catch {
  outDir = __dirname;
}

const json = JSON.stringify(output, null, 2) + '\n';
const outPath = resolve(outDir, '..', 'oh-my-opennewma.schema.json');
writeFileSync(outPath, json);

console.log(`Schema written to ${outPath}`);
