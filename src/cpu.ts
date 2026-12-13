/**
 * The vendor's hybrid-CPU rule for `--threads` (`setup.py`: `cpu_cores`,
 * `hybrid_pool_workers`). The engine's own count is 70% of the logical CPUs —
 * tuned for symmetric CPUs; on a hybrid one the expert pool runs best on the
 * P-cores but the host loop's one plus HALF of the E-cores (measured on an
 * i9-14900KF, 8P + 16E: 15 workers decoded 165 / 116 tok/s against 106 / 84
 * with all 23). The rule only applies when E > P.
 *
 * The vendor reads the core classes in-process (ctypes on Windows); this
 * gateway has no ffi seam, so the SAME Win32 query
 * (`GetLogicalProcessorInformationEx`, RelationProcessorCore, EfficiencyClass)
 * runs in one PowerShell child, once per process. The Linux scan is a direct
 * port of `linux_core_classes` (hybrid PMU lists, else cpu_capacity at 90%).
 */
import fs from 'node:fs';
import path from 'node:path';
import { runChild } from './assets.js';

export interface HybridCores {
  performance: number;
  efficiency: number;
}

/** `hybrid_pool_workers`: None on a symmetric CPU, else P - 1 + E // 2. */
export function hybridPoolWorkers(cores: HybridCores | null): number | null {
  if (!cores) return null;
  const { performance: p, efficiency: e } = cores;
  if (e <= p) return null;
  return Math.max(1, p - 1 + Math.floor(e / 2));
}

/** `cpu_cores`: one class per physical core; the max class is the P-cores
 *  (the vendor counts only the strictly-highest class as performance), and a
 *  CPU on which every core has the same class is not hybrid. */
export function hybridCounts(classes: number[] | null): HybridCores | null {
  if (!classes || classes.length === 0) return null;
  const top = Math.max(...classes);
  if (top === Math.min(...classes)) return null;
  const p = classes.filter((c) => c === top).length;
  return { performance: p, efficiency: classes.length - p };
}

function readText(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    return null;
  }
}

/** A kernel cpulist ("0-7,16") as a set of CPU numbers. */
function cpulist(text: string): Set<number> {
  const out = new Set<number>();
  for (const part of text.split(',')) {
    const [lo, hi] = part.trim().split('-');
    const first = Number(lo);
    if (!Number.isInteger(first)) continue;
    const last = hi === undefined ? first : Number(hi);
    if (!Number.isInteger(last)) continue;
    for (let n = first; n <= last; n++) out.add(n);
  }
  return out;
}

/** Intel's hybrid PMU lists (cpu_core/cpus, cpu_atom/cpus + the LP-E list),
 *  or null on a CPU whose kernel publishes none. */
function linuxHybridPmu(root: string): { p: Set<number>; e: Set<number> } | null {
  const p = readText(path.join(root, 'cpu_core', 'cpus'));
  const e = readText(path.join(root, 'cpu_atom', 'cpus'));
  if (p === null || e === null) return null;
  const pCpus = cpulist(p);
  const eCpus = cpulist(e);
  const low = readText(path.join(root, 'cpu_lowpower', 'cpus'));
  if (low !== null) for (const num of cpulist(low)) eCpus.add(num);
  return pCpus.size > 0 && eCpus.size > 0 ? { p: pCpus, e: eCpus } : null;
}

/** `linux_core_classes`: one 0/1 class per physical core (PMU lists decide
 *  where they say; else a core under 90% of the largest capacity is an
 *  E-core — Turbo Boost Max 3.0 leaves the favored P-cores a few points
 *  apart). Null when the kernel does not say. */
export function linuxCoreClasses(sysRoot = '/sys'): number[] | null {
  const pmu = linuxHybridPmu(path.join(sysRoot, 'devices'));
  const cpuDir = path.join(sysRoot, 'devices', 'system', 'cpu');
  let names: string[];
  try {
    names = fs.readdirSync(cpuDir)
      .filter((name) => /^cpu\d+$/.test(name))
      .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
  } catch {
    return null;
  }
  const seen = new Map<string, number | false | null>();
  let top = 0;
  for (const name of names) {
    const dir = path.join(cpuDir, name);
    const capRaw = readText(path.join(dir, 'cpu_capacity'));
    if (capRaw === null && pmu === null) return null;
    const pkg = readText(path.join(dir, 'topology', 'physical_package_id'));
    const core = readText(path.join(dir, 'topology', 'core_id'));
    const key = pkg !== null && core !== null ? `${pkg}/${core}` : name;
    const capacity = capRaw === null ? 0 : Number(capRaw);
    if (!Number.isFinite(capacity)) return null;
    top = Math.max(top, capacity);
    const num = Number(name.slice(3));
    if (seen.has(key)) continue;
    if (pmu && pmu.e.has(num)) seen.set(key, null);
    else if (pmu && pmu.p.has(num)) seen.set(key, false);
    else seen.set(key, capacity);
  }
  return [...seen.values()].map((c) => (c === null ? 0 : c === false ? 1 : c * 10 >= top * 9 ? 1 : 0));
}

/** The Win32 query in one PowerShell child: the EfficiencyClass byte of every
 *  RelationProcessorCore entry, printed as a comma-separated list. */
const WINDOWS_CLASSES_SCRIPT = `$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class OcrCpuTopo {
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetLogicalProcessorInformationEx(int relationshipType, IntPtr buffer, ref uint returnedLength);
    public static string Classes() {
        uint len = 0;
        GetLogicalProcessorInformationEx(0, IntPtr.Zero, ref len);
        if (len == 0) return "";
        IntPtr buf = Marshal.AllocHGlobal((int)len);
        try {
            if (!GetLogicalProcessorInformationEx(0, buf, ref len)) return "";
            List<int> classes = new List<int>();
            int at = 0;
            while (at + 10 <= (int)len) {
                int rel = Marshal.ReadInt32(buf, at);
                int size = Marshal.ReadInt32(buf, at + 4);
                if (size <= 0) break;
                if (rel == 0) classes.Add(Marshal.ReadByte(buf, at + 9));
                at += size;
            }
            return string.Join(",", classes);
        } finally { Marshal.FreeHGlobal(buf); }
    }
}
"@
[OcrCpuTopo]::Classes()`;

async function windowsCoreClasses(): Promise<number[] | null> {
  const encoded = Buffer.from(WINDOWS_CLASSES_SCRIPT, 'utf16le').toString('base64');
  const run = await runChild(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    { timeoutMs: 20_000 },
  );
  if (!run.ok) return null;
  for (let i = run.lines.length - 1; i >= 0; i--) {
    const line = run.lines[i].trim();
    if (/^\d+(,\d+)*$/.test(line)) return line.split(',').map(Number);
  }
  return null;
}

async function probeHybridCores(): Promise<HybridCores | null> {
  try {
    if (process.platform === 'win32') return hybridCounts(await windowsCoreClasses());
    if (process.platform === 'linux') return hybridCounts(linuxCoreClasses());
    return null;
  } catch {
    return null;
  }
}

let cachedProbe: Promise<HybridCores | null> | undefined;

/** The vendor's `--threads` value for this machine, or null when the engine's
 *  own count stays. Probed once per process; every failure is a soft null. */
export async function hybridThreads(): Promise<number | null> {
  cachedProbe ??= probeHybridCores();
  return hybridPoolWorkers(await cachedProbe);
}

/** Test seam: forget the cached probe (each test wires its own fixture). */
export function resetHybridThreadsCache(): void {
  cachedProbe = undefined;
}

let cachedWsl: boolean | undefined;

/** The vendor's `is_wsl()`: a Linux host running under Windows Subsystem for
 *  Linux (the kernel release names Microsoft). KV streaming is refused there. */
export function isWsl(): boolean {
  if (cachedWsl !== undefined) return cachedWsl;
  cachedWsl = false;
  if (process.platform === 'linux') {
    for (const file of ['/proc/sys/kernel/osrelease', '/proc/version']) {
      try {
        if (/microsoft/i.test(fs.readFileSync(file, 'utf8'))) {
          cachedWsl = true;
          break;
        }
      } catch {
        /* the file is optional */
      }
    }
  }
  return cachedWsl;
}
