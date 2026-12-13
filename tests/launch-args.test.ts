/**
 * The vendor-aligned argv: `--conversation-cache-mib` takes setup's default
 * answer for this machine when the profile is unset (auto with the RAM room,
 * else off), and `--threads` carries the hybrid-CPU rule's count. A profile
 * that names either value keeps it verbatim.
 */
import { describe, expect, test } from 'bun:test';
import { engineArgs } from '../src/launch.js';
import type { PolyCatalogFamily } from '../src/types.js';

const GiB = 2 ** 30;
const ornith = { id: 'ornith' } as unknown as PolyCatalogFamily;
const glm = { id: 'glm' } as unknown as PolyCatalogFamily;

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

describe('--conversation-cache-mib', () => {
  test('an unset profile with RAM room takes setup\'s default answer: auto', () => {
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

describe('--vram-reserve-mib', () => {
  test('the leave-room switch states the engine default 700', () => {
    expect(value(args({ headroom: true }), '--vram-reserve-mib')).toBe('700');
    expect(args({ headroom: false })).not.toContain('--vram-reserve-mib');
  });

  test('a profile value replaces the switch, 0 included', () => {
    expect(value(args({ headroom: true, profile: { drafting: 'auto', vramReserveMib: 1024 } }), '--vram-reserve-mib')).toBe('1024');
    expect(value(args({ profile: { drafting: 'auto', vramReserveMib: 0 } }), '--vram-reserve-mib')).toBe('0');
  });

  test('an explicit extra --vram-reserve-mib wins', () => {
    const argv = args({ profile: { drafting: 'auto', vramReserveMib: 1024 }, extraArgs: ['--vram-reserve-mib', '2048'] });
    expect(argv.filter((token) => token === '--vram-reserve-mib')).toHaveLength(1);
    expect(value(argv, '--vram-reserve-mib')).toBe('2048');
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
  test('a streaming family at a 64K context keeps the KV cache in RAM', () => {
    const argv = args({ family: ornith, ctx: 65536, profile: { drafting: 'auto', kvStreaming: true } });
    expect(value(argv, '--kv-resident')).toBe('32768');
  });

  test('below 64K, on a non-streaming family, or unasked: nothing', () => {
    expect(args({ family: ornith, ctx: 32768, profile: { drafting: 'auto', kvStreaming: true } })).not.toContain('--kv-resident');
    expect(args({ family: glm, ctx: 65536, profile: { drafting: 'auto', kvStreaming: true } })).not.toContain('--kv-resident');
    expect(args({ family: ornith, ctx: 65536 })).not.toContain('--kv-resident');
  });

  test('an explicit extra --kv-resident wins', () => {
    const argv = args({ family: ornith, ctx: 65536, profile: { drafting: 'auto', kvStreaming: true }, extraArgs: ['--kv-resident', '4096'] });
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
    const kv = args({ profile: { drafting: 'auto', kv: 'q8_0' }, family: glm, extraArgs: ['--kv', 'k8v4'] });
    expect(value(kv, '--kv')).toBe('k8v4');
    expect(kv.filter((token) => token === '--kv')).toHaveLength(1);
  });

  test('the person\'s groups land last; untouched generated flags stay', () => {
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
