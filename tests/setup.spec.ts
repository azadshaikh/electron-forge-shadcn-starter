import { it, expect } from 'vitest';
import { validate } from '../scripts/setup.mjs';
const valid = {
  name: 'My Project',
  id: 'org.example.product',
  repo: 'example/product',
  scheme: 'my-product',
  author: 'Example',
  source: 'a'.repeat(40),
};
it('accepts an independent product identity', () => expect(() => validate(valid)).not.toThrow());
it.each([
  { name: '../product' },
  { name: 'COM3' },
  { scheme: 'http' },
  { scheme: 'file' },
  { repo: 'user/../test' },
  { author: 'x\ny' },
  { id: 'A B' },
  { source: 'main' },
])('rejects unsafe identity %j', (patch) => expect(() => validate({ ...valid, ...patch })).toThrow());
