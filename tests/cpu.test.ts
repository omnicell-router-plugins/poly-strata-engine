/**
 * The vendor's hybrid-CPU rule (`setup.py`: `cpu_cores` / `hybrid_pool_workers`).
 * The value the rule yields on an i9-14900KF (8P + 16E: 15) is the vendor's own
 * measured best count; the Linux scan is a port of `linux_core_classes` and is
 * exercised against sysfs fixtures.
 */
import { afterAll, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hybridCounts, hybridPoolWorkers, linuxCoreClasses } from '../src/cpu.js';

const roots: string[] = [];

afterAll(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

function sysRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-cpu-'));
  roots.push(root);
  return root;
}

function writeCpu(root: string, name: string, fields: { cap?: number; pkg?: string; core?: string }): void {
  const dir = path.join(root, 'devices', 'system', 'cpu', name);
  fs.mkdirSync(dir, { recursive: true });
  if (fields.cap !== undefined) fs.writeFileSync(path.join(dir, 'cpu_capacity'), String(fields.cap));
  if (fields.pkg !== undefined && fields.core !== undefined) {
    fs.mkdirSync(path.join(dir, 'topology'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'topology', 'physical_package_id'), fields.pkg);
    fs.writeFileSync(path.join(dir, 'topology', 'core_id'), fields.core);
  }
}

function writePmu(root: string, lists: { core?: string; atom?: string; lowpower?: string }): void {
  for (const [name, value] of Object.entries(lists)) {
    if (value === undefined) continue;
    const dir = path.join(root, 'devices', name === 'core' ? 'cpu_core' : name === 'atom' ? 'cpu_atom' : 'cpu_lowpower');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'cpus'), value);
  }
}

describe('hybridPoolWorkers', () => {
  test('a symmetric CPU keeps the engine default', () => {
    expect(hybridPoolWorkers(null)).toBeNull();
    expect(hybridPoolWorkers({ performance: 8, efficiency: 8 })).toBeNull();
    expect(hybridPoolWorkers({ performance: 8, efficiency: 4 })).toBeNull();
  });

  test('i9-14900KF (8P + 16E) gets the vendor-measured 15', () => {
    expect(hybridPoolWorkers({ performance: 8, efficiency: 16 })).toBe(15);
  });

  test('the vendor formula: P - 1 + E // 2, at least one', () => {
    expect(hybridPoolWorkers({ performance: 4, efficiency: 5 })).toBe(5);
    expect(hybridPoolWorkers({ performance: 2, efficiency: 6 })).toBe(4);
    expect(hybridPoolWorkers({ performance: 1, efficiency: 2 })).toBe(1);
  });
});

describe('hybridCounts', () => {
  test('uniform classes are not hybrid', () => {
    expect(hybridCounts(null)).toBeNull();
    expect(hybridCounts([])).toBeNull();
    expect(hybridCounts([1, 1, 1, 1])).toBeNull();
  });

  test('only the strictly-highest class counts as performance', () => {
    expect(hybridCounts([9, 9, 8, 8, 8])).toEqual({ performance: 2, efficiency: 3 });
  });
});

describe('linuxCoreClasses', () => {
  test('PMU lists decide, one class per physical core (HT siblings fold)', () => {
    const root = sysRoot();
    writePmu(root, { core: '0-3,8-11', atom: '4-7,12-15' });
    // cpu0-3 and cpu8-11 are the P-cores' two threads; cpu4-7/12-15 the E-cores'.
    for (let n = 0; n < 16; n++) {
      const physical = n % 8;
      writeCpu(root, `cpu${n}`, { pkg: '0', core: String(physical) });
    }
    expect(linuxCoreClasses(root)).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
  });

  test('the LP-E list joins the efficiency set', () => {
    const root = sysRoot();
    writePmu(root, { core: '0-3', atom: '4-7', lowpower: '8-11' });
    for (let n = 0; n < 12; n++) writeCpu(root, `cpu${n}`, { pkg: '0', core: String(n) });
    expect(linuxCoreClasses(root)).toEqual([1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  test('without PMU lists, capacity under 90% of the largest is an E-core', () => {
    const root = sysRoot();
    const caps = [1024, 1024, 512, 512];
    caps.forEach((cap, n) => writeCpu(root, `cpu${n}`, { cap, pkg: '0', core: String(n) }));
    expect(linuxCoreClasses(root)).toEqual([1, 1, 0, 0]);
  });

  test('a kernel that says nothing yields null', () => {
    const root = sysRoot();
    writeCpu(root, 'cpu0', {});
    expect(linuxCoreClasses(root)).toBeNull();
    expect(linuxCoreClasses(path.join(root, 'missing'))).toBeNull();
  });
});
