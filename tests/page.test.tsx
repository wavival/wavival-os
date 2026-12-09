import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/page';

describe('HomePage', () => {
  it('names the product in its only heading', () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Wavival OS' })).toBeTruthy();
  });
});
