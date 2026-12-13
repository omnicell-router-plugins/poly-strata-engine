/**
 * The package's own operator copy (ADR-0049): a plugin engine carries its
 * strings, so the console never translates by an engine id. Locale maps are
 * picked by the active language; English is the fallback.
 */
export const DESCRIPTION: Record<string, string> = {
  'en-US':
    'The PolyStrata (simplexai-labs) strata-poly engine: MoE expert-offload GGUF serving through its Python terminal front-end, with GGUF-in-place families from Qwen and Ornith to GLM, DeepSeek, Gemma and Inkling; OpenAI / Anthropic-compatible API.',
  'zh-CN':
    'PolyStrata(simplexai-labs)的 strata-poly 引擎:通过其 Python 终端前端提供 MoE 专家离载 GGUF 推理,支持 Qwen、Ornith、GLM、DeepSeek、Gemma、Inkling 等 GGUF 原地加载系列;提供 OpenAI / Anthropic 兼容 API。',
};

export const PROFILE_INTRO: Record<string, string> = {
  'en-US':
    'PolyStrata starts the vendor\'s Python front-end with a per-model run config. Everything below is written into that config; blank values use the engine\'s own defaults.',
  'zh-CN':
    'PolyStrata 使用按模型生成的运行配置启动厂商 Python 前端。以下选项会写入该配置;留空则使用引擎默认值。',
};

export const SETUP_INTRO: Record<string, string> = {
  'en-US':
    'Install on the asset row downloads the pinned PolyStrata source release, keeps its `terminal/`, and builds the virtualenv from `requirements.txt`; no separate front-end download. An existing PolyStrata install is discovered automatically, or pin it below.',
  'zh-CN':
    '在资产行点击“安装”会下载固定版本的 PolyStrata 源码发行包，保留其中的 `terminal/`，并按 `requirements.txt` 创建虚拟环境；无需另行下载前端。已有的 PolyStrata 安装会被自动发现，也可在下方指定。',
};

export const GROUP_DRAFTING: Record<string, string> = {
  'en-US': 'Drafting',
  'zh-CN': '草稿加速',
};

export const GROUP_PERFORMANCE: Record<string, string> = {
  'en-US': 'Serving',
  'zh-CN': '服务',
};

export const GROUP_VISION: Record<string, string> = {
  'en-US': 'Images',
  'zh-CN': '图像',
};

export const GROUP_KV: Record<string, string> = {
  'en-US': 'KV cache',
  'zh-CN': 'KV 缓存',
};

export const FIELD_DRAFTING: Record<string, string> = {
  'en-US': 'Drafting',
  'zh-CN': '草稿加速',
};

export const HINT_DRAFTING: Record<string, string> = {
  'en-US':
    'Auto keeps the model\'s own draft layer / draft model active (models with an embedded MTP head use it). Off starts the engine with --no-draft: it gives up speculation speed but frees roughly a gigabyte of VRAM for the expert cache and needs less RAM.',
  'zh-CN':
    '自动:保留模型自带的草稿层/草稿模型(内置 MTP 头的模型会使用)。关闭:以 --no-draft 启动,放弃投机加速,但为专家缓存腾出约 1 GB 显存并减少内存占用。',
};

// Same wording as llama.cpp's select and the vendor's own label
// (`drafting.py` LABELS: auto = "Auto (recommended)") — one drafter UI.
export const OPTION_AUTO: Record<string, string> = {
  'en-US': 'Auto (recommended)',
  'zh-CN': '自动（推荐）',
};

export const OPTION_OFF: Record<string, string> = {
  'en-US': 'Off',
  'zh-CN': '关闭',
};

export const FIELD_DRAFT_MODEL: Record<string, string> = {
  'en-US': 'Draft model',
  'zh-CN': '草稿模型',
};

export const HINT_DRAFT_MODEL: Record<string, string> = {
  'en-US':
    'A draft GGUF (an MTP head), or a DFlash2 folder / `.safetensors` file. Blank = the model\'s embedded draft layer, when it has one.',
  'zh-CN':
    '草稿 GGUF(MTP 头),或 DFlash2 文件夹 / `.safetensors` 文件。留空:使用模型内置草稿层(若有)。',
};

export const FIELD_PARALLEL: Record<string, string> = {
  'en-US': 'Requests at once',
  'zh-CN': '并发请求',
};

export const HINT_PARALLEL: Record<string, string> = {
  'en-US': 'The server\'s --parallel value. 1 = one answer at a time (the vendor default); 2–8 pays VRAM for each slot.',
  'zh-CN': '服务器的 --parallel 值。1 = 一次一个回答(厂商默认);2–8 会为每个槽位占用显存。',
};

export const FIELD_CONVERSATION_CACHE: Record<string, string> = {
  'en-US': 'Conversation cache',
  'zh-CN': '会话缓存',
};

export const HINT_CONVERSATION_CACHE: Record<string, string> = {
  'en-US':
    'The engine\'s --conversation-cache-mib: auto keeps several conversations in RAM, up to 8 GiB and less when little RAM is left free once the model is loaded; 0 keeps only the last one. Unset takes the vendor setup\'s default answer for this PC (auto when the RAM can spare it).',
  'zh-CN':
    '引擎的 --conversation-cache-mib:auto 会把多段会话保留在内存中,最高 8 GiB,模型加载后空闲内存越少占用越小;0 只保留最近一段。未设置时采用厂商安装器对本机的默认答案(内存宽裕则为 auto)。',
};

export const OPTION_CACHE_AUTO: Record<string, string> = {
  'en-US': 'auto (up to 8 GiB, 40% of the RAM free after load)',
  'zh-CN': 'auto(最高 8 GiB,为加载后空闲内存的 40%)',
};

export const OPTION_CACHE_OFF: Record<string, string> = {
  'en-US': 'off (the last conversation is kept)',
  'zh-CN': '关闭(仅保留最近一次会话)',
};

export const FIELD_VRAM_RESERVE: Record<string, string> = {
  'en-US': 'VRAM reserve (MiB)',
  'zh-CN': '显存预留(MiB)',
};

export const HINT_VRAM_RESERVE: Record<string, string> = {
  'en-US':
    'The --vram-reserve-mib the engine leaves free for other programs (a game, another model); the expert cache takes that much less. Blank = 700, the engine default (the leave-room switch states it).',
  'zh-CN':
    '引擎为其他程序(游戏、另一个模型)保留的 --vram-reserve-mib,专家缓存相应减少。留空 = 700(引擎默认,与“预留”开关一致)。',
};

export const FIELD_THREADS: Record<string, string> = {
  'en-US': 'CPU threads',
  'zh-CN': 'CPU 线程数',
};

export const HINT_THREADS: Record<string, string> = {
  'en-US':
    'The --threads for the experts outside VRAM. Blank = the vendor\'s hybrid rule (P-cores plus half the E-cores; 15 on an i9-14900KF, which the vendor measured 165/116 against 106/84 tok/s); on a symmetric CPU the engine\'s own count stays.',
  'zh-CN':
    'VRAM 之外专家的 --threads。留空 = 厂商混合核规则(P 核 + 一半 E 核;i9-14900KF 为 15,vendor 实测 165/116 对 106/84 tok/s);对称 CPU 则保持引擎默认。',
};

export const PLACEHOLDER_THREADS: Record<string, string> = {
  'en-US': 'auto (the hybrid rule)',
  'zh-CN': '自动(混合核规则)',
};

export const FIELD_PROMPT_BATCH: Record<string, string> = {
  'en-US': 'Prompt batch 2,048',
  'zh-CN': '提示批处理 2,048',
};

export const HINT_PROMPT_BATCH: Record<string, string> = {
  'en-US':
    'Reads prompts 2,048 tokens at a time (--prompt-batch 2048). The vendor\'s setup writes it only when a card holds every expert of the size; it costs about 320 MiB of VRAM at peak.',
  'zh-CN':
    '提示按 2,048 token 一批读入(--prompt-batch 2048)。厂商安装器仅在显卡装得下全部专家时自动写入;峰值约多占 320 MiB 显存。',
};

export const FIELD_KV_STREAMING: Record<string, string> = {
  'en-US': 'KV cache in RAM',
  'zh-CN': 'KV 缓存放内存',
};

export const HINT_KV_STREAMING: Record<string, string> = {
  'en-US':
    'From a 64K context, keeps the KV cache in RAM and only the attention window in VRAM, so more experts fit on the card (--kv-resident 32768). Opt-in: it can decode slower and use fewer experts (the vendor never turns it on by itself).',
  'zh-CN':
    '上下文达到 64K 起,把 KV 缓存放进内存、显存只留注意力窗口,让更多专家留在显卡上(--kv-resident 32768)。需手动开启:可能解码变慢(厂商不会自动启用)。',
};

export const FIELD_MMPROJ: Record<string, string> = {
  'en-US': 'Vision projector',
  'zh-CN': '视觉投影器',
};

export const HINT_MMPROJ: Record<string, string> = {
  'en-US':
    'The mmproj GGUF for images. Blank = scan beside the weights (same folder, then its parents); a catalog install keeps it at the repository root.',
  'zh-CN':
    '用于图像的 mmproj GGUF。留空:在权重旁扫描(同目录,再向上查找);目录安装会把投影器放在仓库根目录。',
};

export const FIELD_KV: Record<string, string> = {
  'en-US': 'KV cache type',
  'zh-CN': 'KV 缓存类型',
};

export const HINT_KV: Record<string, string> = {
  'en-US': 'Only the words this family\'s engine code accepts are offered; fp16 is the engine default.',
  'zh-CN': '仅列出该系列引擎代码支持的类型;fp16 为引擎默认。',
};

export const OPTION_FP16: Record<string, string> = {
  'en-US': 'fp16 (engine default)',
  'zh-CN': 'fp16(引擎默认)',
};

export const FIELD_WORKSPACE: Record<string, string> = {
  'en-US': 'PolyStrata terminal',
  'zh-CN': 'PolyStrata 终端',
};

export const HINT_WORKSPACE: Record<string, string> = {
  'en-US':
    'Blank = auto-discover the gateway-managed `<OCR home>/poly-strata/terminal`, a PolyStrata installer folder, or a checkout in a conventional place. Pin the folder containing `serve/server.py` (or the checkout root, whose `terminal/` is used).',
  'zh-CN':
    '留空 = 自动发现网关托管的 `<OCR 主目录>/poly-strata/terminal`、PolyStrata 安装器的目录，或常见位置的源码检出。也可指定包含 `serve/server.py` 的目录（或仓库根目录，自动使用其 `terminal/`）。',
};

export const FIELD_DATA_ROOT: Record<string, string> = {
  'en-US': 'Engine data folder',
  'zh-CN': '引擎数据目录',
};

export const HINT_DATA_ROOT: Record<string, string> = {
  'en-US': 'Tokenizer packs, run configs and logs. Blank = `<OCR home>/poly-strata/data`.',
  'zh-CN': '分词器包、运行配置与日志。留空 = `<OCR 主目录>/poly-strata/data`。',
};

export const FIELD_PYTHON: Record<string, string> = {
  'en-US': 'Python interpreter',
  'zh-CN': 'Python 解释器',
};

export const HINT_PYTHON: Record<string, string> = {
  'en-US':
    'Runs `serve/server.py`. Blank = the workspace `.venv` interpreter, else a system Python the gateway finds (including python.org installs not on PATH).',
  'zh-CN':
    '用于运行 `serve/server.py`。留空 = 工作区 `.venv` 解释器；没有时使用网关找到的系统 Python(包括未加入 PATH 的 python.org 安装)。',
};

export const PART_FRONT_END: Record<string, string> = {
  'en-US': 'Python front-end',
  'zh-CN': 'Python 前端',
};

