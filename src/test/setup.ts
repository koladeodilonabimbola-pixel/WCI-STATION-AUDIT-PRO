import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  // reset IndexedDB not available in jsdom fully; tests use service functions
});