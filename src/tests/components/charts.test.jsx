import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HorizontalBarChart, tickBulat } from '@/components/charts';

// ResizeObserver palsu yang memberi ukuran tetap, supaya Recharts bisa
// menghitung area gambar di jsdom
class ResizeObserverPalsu {
  constructor(callback) {
    this.callback = callback;
  }

  observe(element) {
    this.callback([{ target: element, contentRect: { width: 600, height: 340 } }], this);
  }

  disconnect() {}

  unobserve() {}
}

global.ResizeObserver = ResizeObserverPalsu;

const DATA = [
  { label: 'Kaos Polos + Celana Chino', value: 4 },
  { label: 'Topi + Jam Tangan', value: 6 },
];

describe('tickBulat', () => {
  it('memilih tick bilangan bulat yang menutupi nilai maksimum', () => {
    expect(tickBulat(6)).toEqual([0, 2, 4, 6]);
    expect(tickBulat(49.57)).toEqual([0, 10, 20, 30, 40, 50]);
  });

  it('menangani nilai kosong atau nol', () => {
    expect(tickBulat(0)).toEqual([0, 1]);
    expect(tickBulat(-5)).toEqual([0, 1]);
  });
});

describe('HorizontalBarChart', () => {
  it('menggambar batang dengan lebar lebih dari nol', () => {
    const { container } = render(
      <HorizontalBarChart data={DATA} dataKey="value" labelKey="label" height={340} showValue />,
    );

    const batang = container.querySelectorAll('.recharts-bar-rectangle path');
    expect(batang.length).toBe(DATA.length);

    for (const bar of batang) {
      expect(Number(bar.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(bar.getAttribute('height'))).toBeGreaterThan(0);
    }
  });

  it('memakai tick bulat pada sumbu nilai', () => {
    const { container } = render(
      <HorizontalBarChart data={DATA} dataKey="value" labelKey="label" height={340} />,
    );

    // Label sumbu nilai (bukan label kategori)
    const labelTick = [...container.querySelectorAll('.recharts-cartesian-axis-tick-value')]
      .map((t) => t.textContent)
      .filter((t) => /^-?\d+(\.\d+)?$/.test(t || ''));

    expect(labelTick.length).toBeGreaterThan(0);
    for (const label of labelTick) {
      expect(label).toMatch(/^\d+$/);
    }
    expect(labelTick).toEqual(['0', '2', '4', '6']);
  });
});
