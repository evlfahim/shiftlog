import { describe, it, expect } from 'vitest';
import { hello, CORE_VERSION } from '../src/index.js';

describe('core scaffold', () => {
  it('exports hello()', () => {
    expect(hello()).toBe('shiftlog-core');
  });
  it('has a version', () => {
    expect(CORE_VERSION).toBe('0.1.0');
  });
});
