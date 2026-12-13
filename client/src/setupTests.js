import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// jsdom has no canvas or object URLs. Stub them so components render without drawing.
HTMLCanvasElement.prototype.getContext = () => null;
URL.createObjectURL = vi.fn(() => 'blob:mock');
URL.revokeObjectURL = vi.fn();
