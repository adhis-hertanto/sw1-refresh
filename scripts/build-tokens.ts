/**
 * Writes the fluid type, spacing and size scales from src/lib/fluid.ts into
 * src/styles/tokens.css, between the GENERATED markers. Run: npm run tokens
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderTokenBlock } from '../src/lib/fluid.ts';

const file = fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url));
const START = '/* GENERATED:START */';
const END = '/* GENERATED:END */';

const css = readFileSync(file, 'utf8');
const from = css.indexOf(START);
const to = css.indexOf(END);
if (from === -1 || to === -1) throw new Error('tokens.css is missing the GENERATED markers');

const next = `${css.slice(0, from + START.length)}\n${renderTokenBlock()}\n  ${css.slice(to)}`;
writeFileSync(file, next);
console.log('tokens.css updated');
