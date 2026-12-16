/**
 * Architecture-driven and capability-aware CLI argument resolution for
 * `strata-poly`: KV options, WDDM/UMA/Metal VRAM reserves, hybrid CPU threads,
 * KV streaming, Inkling2 drafter guards, binary capability gating, and
 * `user_args.merge`.
 */
import { describe, expect, test } from 'bun:test';
import { ARCH_SPECS, effectivePleMode } from '../src/arch-adapter.js';
import { parsePolyHelp } from '../src/capabilities.js';
import { POLY_CATALOG } from '../src/catalog.js';
import { engineArgs, wddmReserveFloorMib } from '../src/launch.js';
import { resolveMachineContext } from '../src/machine.js';
import type { PolyCatalogFamily } from '../src/types.js';

const GiB = 2 ** 30;
const ornith = { id: 'ornith' } as unknown as PolyCatalogFamily;
const groot = { id: 'groot' } as unknown as PolyCatalogFamily;
const glm = { id: 'glm' } as unknown as PolyCatalogFamily;
const qwen4 = {
  id: 'qwen4',
  architectures: ['qwen4exp'],
  layout: { kind: 'gguf-inplace', arch: 'qwen4exp' },
} as unknown as PolyCatalogFamily;
const qwen4expFamily = {
  id: 'qwen',
  architectures: ['qwen4exp'],
  layout: { kind: 'gguf-inplace', arch: 'qwen4exp' },
} as unknown as PolyCatalogFamily;

function args(overrides: Partial<Parameters<typeof engineArgs>[0]> = {}): string[] {
  return engineArgs({
    profile: { drafting: 'auto' },
    ctx: 32768,
    modelPath: 'model.gguf',
    profilePath: 'profile.txt',
    headroom: false,
    extraArgs: [],
    ...overrides,
  });
}

function value(argv: string[], flag: string): string | undefined {
  const at = argv.indexOf(flag);
  return at >= 0 ? argv[at + 1] : undefined;
}

describe('the shipped architecture compatibility matrix', () => {
  test('has an explicit compatibility entry for every architecture in the catalog', () => {
    const catalogArches = new Set(POLY_CATALOG.families.flatMap((family) => [
      ...(family.architectures ?? []),
      ...(family.layout?.arch ? [family.layout.arch] : []),
    ]));
    for (const arch of catalogArches) {
      expect(Object.hasOwn(ARCH_SPECS, arch)).toBe(true);
    }
  });
});

describe('--conversation-cache-mib', () => {
  test('an unset profile with RAM room takes setup default answer: auto', () => {
    expect(value(args({ ramGb: 22, ramBytes: 64 * GiB }), '--conversation-cache-mib')).toBe('auto');
  });

  test('an unset profile without the headroom stays off', () => {
    expect(value(args({ ramGb: 22, ramBytes: 28 * GiB }), '--conversation-cache-mib')).toBeUndefined();
  });

  test('the gate needs 8 GB over the model estimate', () => {
    expect(value(args({ ramGb: 22, ramBytes: 30 * GiB }), '--conversation-cache-mib')).toBe('auto');
    expect(value(args({ ramGb: 22, ramBytes: 29 * GiB }), '--conversation-cache-mib')).toBeUndefined();
  });

  test('an explicit auto stands even on a small machine', () => {
    expect(value(args({ profile: { drafting: 'auto', conversationCacheMib: 'auto' }, ramGb: 90, ramBytes: 16 * GiB }), '--conversation-cache-mib')).toBe('auto');
  });

  test('0 is off and a budget is written verbatim', () => {
    expect(value(args({ profile: { drafting: 'auto', conversationCacheMib: 0 }, ramGb: 22, ramBytes: 64 * GiB }), '--conversation-cache-mib')).toBeUndefined();
    expect(value(args({ profile: { drafting: 'auto', conversationCacheMib: 4096 } }), '--conversation-cache-mib')).toBe('4096');
  });
});

describe('--threads', () => {
  test('the hybrid count is written', () => {
    expect(value(args({ threads: 15 }), '--threads')).toBe('15');
  });

  test('a symmetric CPU (null) writes nothing', () => {
    expect(args({ threads: null })).not.toContain('--threads');
    expect(args({})).not.toContain('--threads');
  });

  test('an explicit extra --threads wins', () => {
    const argv = args({ threads: 15, extraArgs: ['--threads', '8'] });
    expect(argv.filter((token) => token === '--threads')).toHaveLength(1);
    expect(value(argv, '--threads')).toBe('8');
  });
});

describe('--vram-reserve-mib across platforms and hardware', () => {
  test('the leave-room switch states 700 on discrete targets and omits on off', () => {
    const winCuda = resolveMachineContext({ target: 'cuda13', platform: 'win32', wsl: false });
    expect(value(args({ headroom: true, machine: winCuda }), '--vram-reserve-mib')).toBe('700');
    expect(args({ headroom: false, machine: winCuda })).not.toContain('--vram-reserve-mib');
  });

  test('a profile value replaces the switch, 0 included', () => {
    expect(value(args({ headroom: true, profile: { drafting: 'auto', vramReserveMib: 1024 } }), '--vram-reserve-mib')).toBe('1024');
    expect(value(args({ profile: { drafting: 'auto', vramReserveMib: 0 } }), '--vram-reserve-mib')).toBe('0');
  });

  test('the Windows WDDM floor table matches the vendor thresholds', () => {
    expect(wddmReserveFloorMib(undefined)).toBeUndefined();
    expect(wddmReserveFloorMib(0)).toBeUndefined();
    expect(wddmReserveFloorMib(4096)).toBeUndefined();
    expect(wddmReserveFloorMib(5.5 * 1024)).toBe(640);
    expect(wddmReserveFloorMib(8192)).toBe(640);
    expect(wddmReserveFloorMib(9.5 * 1024)).toBe(960);
    expect(wddmReserveFloorMib(12288)).toBe(960);
    expect(wddmReserveFloorMib(15 * 1024)).toBe(1280);
    expect(wddmReserveFloorMib(24576)).toBe(1280);
  });

  test('Windows discrete GPUs use the WDDM floor for every family; HIP UMA stays 700; Metal omits', () => {
    const expected = process.platform === 'win32' ? '960' : '700';
    expect(value(args({ family: qwen4expFamily, headroom: true, vramMb: 12288, target: 'cuda' }), '--vram-reserve-mib')).toBe(expected);
    expect(value(args({ arch: 'gemma4', headroom: true, vramMb: 12288, target: 'cuda' }), '--vram-reserve-mib')).toBe(expected);

    // Explicit simulated Windows discrete vs Windows UMA iGPU vs macOS Metal:
    const winDiscrete = resolveMachineContext({ target: 'cuda13', vramMb: 12288, platform: 'win32', wsl: false });
    expect(value(args({ arch: 'qwen4exp', headroom: true, machine: winDiscrete }), '--vram-reserve-mib')).toBe('960');
    expect(value(args({ arch: 'gemma4', headroom: true, machine: winDiscrete }), '--vram-reserve-mib')).toBe('960');

    const winIgpu = resolveMachineContext({ target: 'hip-igpu', vramMb: 16384, platform: 'win32', wsl: false });
    expect(value(args({ arch: 'qwen4exp', headroom: true, machine: winIgpu }), '--vram-reserve-mib')).toBe('700');

    const macMetal = resolveMachineContext({ target: 'metal', vramMb: 32768, platform: 'darwin', arch: 'arm64', wsl: false });
    expect(value(args({ arch: 'qwen4exp', headroom: true, machine: macMetal }), '--vram-reserve-mib')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', headroom: true, machine: macMetal, profile: { drafting: 'auto', vramReserveMib: 512 } }), '--vram-reserve-mib')).toBe('512');

    expect(value(args({ family: qwen4expFamily, headroom: true, vramMb: 12288, target: 'cpu' }), '--vram-reserve-mib')).toBe('700');
    expect(value(args({ family: ornith, headroom: true, machine: winDiscrete }), '--vram-reserve-mib')).toBe('960');
    expect(value(args({ family: qwen4expFamily, headroom: true, target: 'cuda' }), '--vram-reserve-mib')).toBe('700');
    expect(value(args({ family: qwen4expFamily, headroom: true, vramMb: 12288, target: 'cuda', profile: { drafting: 'auto', vramReserveMib: 700 } }), '--vram-reserve-mib')).toBe('700');
  });

  test('an explicit extra --vram-reserve-mib wins', () => {
    const argv = args({ profile: { drafting: 'auto', vramReserveMib: 1024 }, extraArgs: ['--vram-reserve-mib', '2048'] });
    expect(argv.filter((token) => token === '--vram-reserve-mib')).toHaveLength(1);
    expect(value(argv, '--vram-reserve-mib')).toBe('2048');
  });
});

describe('--kv across architectures, hardware, and binary capabilities', () => {
  test('qwen4exp omits fp16 default, gates Qwen4-only NVFP4, and drops other unsupported types', () => {
    expect(value(args({ arch: 'qwen4exp', ctx: 32768, vramMb: 8192 }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'fp16' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'auto' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'q8_0' } }), '--kv')).toBe('q8_0');
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'q4_0' } }), '--kv')).toBe('q4_0');
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'nvfp4' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', family: qwen4, profile: { drafting: 'auto', kv: 'nvfp4' } }), '--kv')).toBe('nvfp4');
    expect(value(args({ arch: 'qwen4exp', family: qwen4, profile: { drafting: 'auto', kv: 'fp4' } }), '--kv')).toBe('nvfp4');
    // strata.exe formats that strata-poly rejects on qwen4exp are never emitted.
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'int8' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', profile: { drafting: 'auto', kv: 'k8v4' } }), '--kv')).toBeUndefined();
  });

  test('Qwen4 generic KV kernels remain available on CPU, HIP, and Metal but NVFP4 does not', () => {
    for (const target of ['cpu', 'hip-rdna3', 'metal']) {
      const machine = resolveMachineContext({ target });
      expect(value(args({
        arch: 'qwen4exp',
        family: qwen4,
        machine,
        profile: { drafting: 'auto', kv: 'q8_0' },
      }), '--kv')).toBe('q8_0');
      expect(value(args({
        arch: 'qwen4exp',
        family: qwen4,
        machine,
        profile: { drafting: 'auto', kv: 'q4_0' },
      }), '--kv')).toBe('q4_0');
      expect(args({
        arch: 'qwen4exp',
        family: qwen4,
        machine,
        profile: { drafting: 'auto', kv: 'nvfp4' },
      })).not.toContain('--kv');
    }
  });

  test('Turing SM75 excludes SM80+ kernels (nvfp4 on qwen4exp, fp8 on inkling2); Ada SM89 accepts them', () => {
    const sm75 = resolveMachineContext({ target: 'cuda13', gpuHw: { cudaSm: 75, probed: true }, wsl: false });
    const sm89 = resolveMachineContext({ target: 'cuda13', gpuHw: { cudaSm: 89, probed: true }, wsl: false });
    expect(value(args({ arch: 'qwen4exp', family: qwen4, machine: sm75, profile: { drafting: 'auto', kv: 'nvfp4' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'qwen4exp', family: qwen4, machine: sm89, profile: { drafting: 'auto', kv: 'nvfp4' } }), '--kv')).toBe('nvfp4');
    expect(value(args({ arch: 'inkling2', machine: sm75, profile: { drafting: 'auto', kv: 'fp8' } }), '--kv')).toBeUndefined();
    expect(value(args({ arch: 'inkling2', machine: sm89, profile: { drafting: 'auto', kv: 'fp8' } }), '--kv')).toBe('fp8');
  });

  test('gemma4 and catalog families honor their own valid KV formats', () => {
    expect(value(args({ arch: 'gemma4', profile: { drafting: 'auto', kv: 'int8' } }), '--kv')).toBe('int8');
    expect(value(args({ arch: 'gemma4', profile: { drafting: 'auto', kv: 'int8k' } }), '--kv')).toBe('int8k');
    expect(value(args({ family: ornith, profile: { drafting: 'auto', kv: 'q8_0' } }), '--kv')).toBe('q8_0');
    expect(value(args({ family: groot, profile: { drafting: 'auto', kv: 'q8_0' } }), '--kv')).toBeUndefined();
    expect(value(args({ family: ornith, ctx: 32768, profile: { drafting: 'auto', kv: 'q8_0' } }), '--kv')).toBe('q8_0');
    expect(value(args({ family: ornith, ctx: 32768, vramMb: 8192 }), '--kv')).toBeUndefined();
  });

  test('older binary capabilities suppress unsupported flags and KV formats gracefully', () => {
    const oldBinary = parsePolyHelp([
      'usage: strata-poly --model PATH --max-context N --expert-profile PATH',
      '  --kv FMT   KV format (fp16, q8_0, q4_0)',
      '  --vram-reserve-mib N',
    ].join('\n'));
    const argv = args({
      arch: 'qwen4exp',
      binaryCaps: oldBinary,
      headroom: true,
      profile: { drafting: 'auto', kv: 'nvfp4', promptBatch: true },
    });
    expect(argv).not.toContain('--kv'); // nvfp4 not in binary's kvFormats
    expect(argv).not.toContain('--prompt-batch'); // flag absent from binary
    expect(argv).toContain('--vram-reserve-mib');
  });

  test('a newly discovered binary format still needs an architecture policy before launch', () => {
    const futureBinary = parsePolyHelp([
      'usage: strata-poly --model PATH --kv FMT',
      '  --kv FMT  KV cache formats: fp16, q8_0, q5_1',
    ].join('\n'));
    const argv = args({
      arch: 'qwen4exp',
      binaryCaps: futureBinary,
      profile: { drafting: 'auto', kv: 'q5_1' },
    });

    expect(argv).not.toContain('--kv');
  });

  test('extra arguments still override the generated KV type', () => {
    const argv = args({ arch: 'qwen4exp', ctx: 32768, vramMb: 24576, extraArgs: ['--kv', 'fp8'] });
    expect(argv.filter((token) => token === '--kv')).toHaveLength(1);
    expect(value(argv, '--kv')).toBe('fp8');
  });
});

describe('inkling2 external drafter guard', () => {
  test('omits --draft-model on HIP or parallel >= 2 for inkling2, keeps on CUDA parallel=1', () => {
    const cuda = resolveMachineContext({ target: 'cuda13', wsl: false });
    const hip = resolveMachineContext({ target: 'hip-rdna3', wsl: false });
    expect(value(args({ arch: 'inkling2', machine: cuda, profile: { drafting: 'auto', draftModel: 'draft.gguf', parallel: 1 } }), '--draft-model')).toBe('draft.gguf');
    expect(value(args({ arch: 'inkling2', machine: hip, profile: { drafting: 'auto', draftModel: 'draft.gguf', parallel: 1 } }), '--draft-model')).toBeUndefined();
    expect(value(args({ arch: 'inkling2', machine: cuda, profile: { drafting: 'auto', draftModel: 'draft.gguf', parallel: 2 } }), '--draft-model')).toBeUndefined();
  });
});

describe('--prompt-batch', () => {
  test('the switch writes the vendor value 2048', () => {
    expect(value(args({ profile: { drafting: 'auto', promptBatch: true } }), '--prompt-batch')).toBe('2048');
  });

  test('absent unless asked', () => {
    expect(args({})).not.toContain('--prompt-batch');
  });
});

describe('--kv-resident (the vendor --kv-streaming on)', () => {
  test('a streaming family at >= 64K ctx off WSL keeps the KV cache in RAM', () => {
    const nonWsl = resolveMachineContext({ target: 'cuda13', wsl: false });
    expect(value(args({ family: ornith, ctx: 65536, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true } }), '--kv-resident')).toBe('32768');
    expect(value(args({ arch: 'qwen35moe', ctx: 65536, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true } }), '--kv-resident')).toBeUndefined();
    expect(value(args({ family: groot, ctx: 65536, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true } }), '--kv-resident')).toBeUndefined();
  });

  test('below 64K, on a non-streaming arch, under WSL, or unasked: nothing', () => {
    const nonWsl = resolveMachineContext({ target: 'cuda13', wsl: false });
    const wsl = resolveMachineContext({ target: 'cuda13', wsl: true });
    expect(args({ family: ornith, ctx: 32768, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true } })).not.toContain('--kv-resident');
    expect(args({ family: ornith, ctx: 65536, machine: wsl, profile: { drafting: 'auto', kvStreaming: true } })).not.toContain('--kv-resident');
    expect(args({ family: glm, ctx: 65536, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true } })).not.toContain('--kv-resident');
    expect(args({ family: ornith, ctx: 65536, machine: nonWsl })).not.toContain('--kv-resident');
  });

  test('an explicit extra --kv-resident wins', () => {
    const nonWsl = resolveMachineContext({ target: 'cuda13', wsl: false });
    const argv = args({ family: ornith, ctx: 65536, machine: nonWsl, profile: { drafting: 'auto', kvStreaming: true }, extraArgs: ['--kv-resident', '4096'] });
    expect(argv.filter((token) => token === '--kv-resident')).toHaveLength(1);
    expect(value(argv, '--kv-resident')).toBe('4096');
  });
});

describe('the vendor argv order', () => {
  test('model, context and expert profile lead', () => {
    const argv = args({});
    expect(argv.slice(0, 6)).toEqual(['--model', 'model.gguf', '--max-context', '32768', '--expert-profile', 'profile.txt']);
  });
});

describe('extra arguments override any generated flag (user_args merge)', () => {
  test('the model and context can be replaced, one occurrence each', () => {
    const argv = args({ extraArgs: ['--model', 'other.gguf', '--max-context', '131072'] });
    expect(argv.filter((token) => token === '--model')).toHaveLength(1);
    expect(argv.filter((token) => token === '--max-context')).toHaveLength(1);
    expect(value(argv, '--model')).toBe('other.gguf');
    expect(value(argv, '--max-context')).toBe('131072');
  });

  test('the conversation cache and KV type can be replaced', () => {
    const cacheOff = args({ extraArgs: ['--conversation-cache-mib', '0'] });
    expect(cacheOff.filter((token) => token === '--conversation-cache-mib')).toHaveLength(1);
    expect(value(cacheOff, '--conversation-cache-mib')).toBe('0');
    const kv = args({ profile: { drafting: 'auto', kv: 'q8_0' }, family: glm, extraArgs: ['--kv', 'fp8'] });
    expect(value(kv, '--kv')).toBe('fp8');
    expect(kv.filter((token) => token === '--kv')).toHaveLength(1);
  });

  test('the person groups land last; untouched generated flags stay', () => {
    const argv = args({ extraArgs: ['--kv', 'q8_0'] });
    expect(argv[argv.length - 2]).toBe('--kv');
    expect(argv[argv.length - 1]).toBe('q8_0');
    expect(value(argv, '--max-context')).toBe('32768');
  });

  test('a multi-value group stays whole and a bare value joins its flag', () => {
    const argv = args({ extraArgs: ['--control-vector-layer-range', '4', '44'] });
    expect(value(argv, '--control-vector-layer-range')).toBe('4');
    expect(argv[argv.length - 1]).toBe('44');
  });
});

describe('--ple-direct / --ple-mmap (resource-aware PLE I/O)', () => {
  test('selects direct on tight RAM (64 GB with ~29 GB experts + 27 GB PLE) and mmap on ample RAM (128 GB)', () => {
    const pleBytes = 26.8 * GiB;
    const expertsRam = 28.7 * GiB;
    expect(effectivePleMode({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      ramExpertsBytes: expertsRam,
    })).toBe('direct');
    expect(effectivePleMode({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 128 * GiB,
      ramAvailableBytes: 96 * GiB,
      ramExpertsBytes: expertsRam,
    })).toBe('mmap');
    // Explicit choices and extraArgs override auto sizing cleanly.
    expect(effectivePleMode({ arch: 'qwen4exp', pleBytes, choice: 'mmap', ramBytes: 64 * GiB, ramAvailableBytes: 20 * GiB, ramExpertsBytes: expertsRam })).toBe('mmap');
    expect(effectivePleMode({ arch: 'qwen4exp', pleBytes, choice: 'direct', ramBytes: 128 * GiB, ramAvailableBytes: 96 * GiB, ramExpertsBytes: expertsRam })).toBe('direct');
    expect(effectivePleMode({ arch: 'qwen4exp', pleBytes, extraArgs: ['--ple-direct'] })).toBeNull();
    expect(effectivePleMode({ arch: 'qwen35moe', pleBytes })).toBeNull();

    // Mechanical HDD and network shares keep `mmap` under auto even on tight RAM,
    // while explicit `direct` still honors operator override.
    expect(effectivePleMode({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 10 * GiB,
      ramExpertsBytes: expertsRam,
      storageMedia: 'hdd',
    })).toBe('mmap');
    expect(effectivePleMode({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 10 * GiB,
      ramExpertsBytes: expertsRam,
      storageMedia: 'network',
    })).toBe('mmap');
    expect(effectivePleMode({
      arch: 'qwen4exp',
      pleBytes,
      choice: 'direct',
      ramBytes: 64 * GiB,
      ramAvailableBytes: 10 * GiB,
      ramExpertsBytes: expertsRam,
      storageMedia: 'hdd',
    })).toBe('direct');
  });

  test('engineArgs emits --ple-direct / --ple-mmap and respects extraArgs overrides', () => {
    const pleBytes = 26.8 * GiB;
    const ramExpertsBytes = 28.7 * GiB;
    const tightArgv = args({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      ramExpertsBytes,
    });
    expect(tightArgv).toContain('--ple-direct');
    expect(tightArgv).not.toContain('--ple-mmap');

    const ampleArgv = args({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 128 * GiB,
      ramAvailableBytes: 96 * GiB,
      ramExpertsBytes,
    });
    expect(ampleArgv).toContain('--ple-mmap');
    expect(ampleArgv).not.toContain('--ple-direct');

    const pinnedArgv = args({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      ramExpertsBytes,
      profile: { drafting: 'auto', pleMode: 'mmap' },
    });
    expect(pinnedArgv).toContain('--ple-mmap');
    expect(pinnedArgv).not.toContain('--ple-direct');

    const userOverride = args({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 128 * GiB,
      ramAvailableBytes: 96 * GiB,
      ramExpertsBytes,
      extraArgs: ['--ple-direct'],
    });
    expect(userOverride).toContain('--ple-direct');
    expect(userOverride).not.toContain('--ple-mmap');

    const hddAutoArgv = args({
      arch: 'qwen4exp',
      pleBytes,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 10 * GiB,
      ramExpertsBytes,
      storageMedia: 'hdd',
    });
    expect(hddAutoArgv).toContain('--ple-mmap');
    expect(hddAutoArgv).not.toContain('--ple-direct');
  });
});
