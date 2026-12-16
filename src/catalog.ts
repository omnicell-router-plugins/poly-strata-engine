/**
 * The PolyStrata catalog, generated from the vendor's own family tables
 * (`terminal/setup.py` at 0.2.20-poly.14): repository, pinned revision,
 * every shard's byte count and sha256, the projector, the seed expert
 * profile, and the GGUF architecture names the strata-poly engine reads.
 *
 * Generated data, not hand-edited: regenerate with `gen-catalog.py`.
 */
import type { PolyCatalog } from './types.js';

export const POLY_CATALOG: PolyCatalog = {
  "version": "PolyStrata 0.2.20-poly.14",
  "families": [
    {
      "id": "glm",
      "title": "GLM 5.3 Flash",
      "by": "files from neuralll, Unsloth and patrickbdevaney",
      "about": "another model, with its own engine: Linux, one NVIDIA card (run on 32 GB), 64-128 GB of RAM",
      "architectures": [
        "glm5-next",
        "glm5next"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "3.0BIT",
          "about": "the whole model: 3-bit GSQ-RCO experts, Q4_K attention",
          "repo": "neuralll/GLM-5.3-Flash-GSQ-RCO-3.0bit-Q4Kattn-GGUF",
          "revision": "7feedfeb5ee924bfbe0064c63b124728b443ddc0",
          "files": [
            {
              "path": "GLM-5.3-Flash-GSQ-RCO-3.0bit-q4kattn.gguf",
              "size": 113585695168,
              "sha256": "5f03b74ffe7513479795ca60a0fd8c40cbb3101769672b2c91b3df01138d9f6d"
            }
          ],
          "anchor": "GLM-5.3-Flash-GSQ-RCO-3.0bit-q4kattn.gguf",
          "downloadBytes": 113585695168,
          "ramGb": 96,
          "arenaGb": 107.2,
          "vendor": true,
          "profile": "expert-profile-glm.txt"
        },
        {
          "id": "UD-IQ2_XXS",
          "about": "the whole model at about 2 bits (Unsloth): less RAM, reads faster, writes slower",
          "repo": "unsloth/GLM-5.3-Flash-GGUF",
          "revision": "621d456e93e926e4b52f85cff5f634358c1828f9",
          "files": [
            {
              "path": "UD-IQ2_XXS/GLM-5.3-Flash-UD-IQ2_XXS-00001-of-00004.gguf",
              "size": 9429888,
              "sha256": "d9605eec5aa2c14fc9ccff1ba3341a1e9a1476b08714d41cd43d0e10a4db3f7a"
            },
            {
              "path": "UD-IQ2_XXS/GLM-5.3-Flash-UD-IQ2_XXS-00002-of-00004.gguf",
              "size": 49896298080,
              "sha256": "d51a3d9ca05022d53e71753df75ee64ed5fd4e47655650ae023e9717b3ec158d"
            },
            {
              "path": "UD-IQ2_XXS/GLM-5.3-Flash-UD-IQ2_XXS-00003-of-00004.gguf",
              "size": 49248507840,
              "sha256": "89180f13784dc1128586b98adf1ca876279881a20bc4f01747703ce352563372"
            },
            {
              "path": "UD-IQ2_XXS/GLM-5.3-Flash-UD-IQ2_XXS-00004-of-00004.gguf",
              "size": 2690716000,
              "sha256": "9e0ef47daa1fdffce3cf2ac1594ce4634d176ad018be6e692729757f38d5fbf6"
            }
          ],
          "anchor": "UD-IQ2_XXS/GLM-5.3-Flash-UD-IQ2_XXS-00001-of-00004.gguf",
          "downloadBytes": 101844951808,
          "ramGb": 82,
          "arenaGb": 92.5,
          "vramBesideGb": 12.5,
          "vendor": true,
          "profile": "expert-profile-glm.txt"
        },
        {
          "id": "REAP50-Q3_K_M",
          "about": "half the routed experts (REAP50), 3-bit K-quant: less RAM",
          "repo": "patrickbdevaney/GLM-5.3-Flash-REAP50-GGUF",
          "revision": "46cb1bb887721d919e978d2f3eb18da245fecd77",
          "files": [
            {
              "path": "GLM-5.3-Flash-REAP50-Q3_K_M.gguf",
              "size": 78776759712,
              "sha256": "5a865918aea87a362ff8ae419581a0447929bfd68534a44d1125b394c272762d"
            }
          ],
          "anchor": "GLM-5.3-Flash-REAP50-Q3_K_M.gguf",
          "downloadBytes": 78776759712,
          "ramGb": 60,
          "arenaGb": 72.1,
          "vramBesideGb": 11,
          "vendor": true,
          "profile": "expert-profile-glm-reap50.txt"
        }
      ]
    },
    {
      "id": "deepseek",
      "title": "DeepSeek V4 Flash",
      "by": "DeepSeek; quantized by Unsloth",
      "about": "another model on GLM's engine: Linux, one NVIDIA card (run on 32 GB), ~72 GB of RAM beside it; a 91 GB download, no images",
      "architectures": [
        "deepseek4"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-IQ2_XXS",
          "about": "2-bit i-quant experts (Unsloth Dynamic), 3-bit and MXFP4 where they write",
          "repo": "unsloth/DeepSeek-V4-Flash-0731-GGUF",
          "revision": "fbbb5b93fb787c21338159b0af3318bb3f4d9768",
          "files": [
            {
              "path": "UD-IQ2_XXS/DeepSeek-V4-Flash-0731-UD-IQ2_XXS-00001-of-00003.gguf",
              "size": 5257664,
              "sha256": "c58c9d62eac7b62e9578b52613f425e48313d7212ab8d1d76caed8ea8de26595"
            },
            {
              "path": "UD-IQ2_XXS/DeepSeek-V4-Flash-0731-UD-IQ2_XXS-00002-of-00003.gguf",
              "size": 49890588800,
              "sha256": "65a113df6d4469f16db6882b6919e153c464c3c78c833f5e1b41a33803cdbd52"
            },
            {
              "path": "UD-IQ2_XXS/DeepSeek-V4-Flash-0731-UD-IQ2_XXS-00003-of-00003.gguf",
              "size": 40964890464,
              "sha256": "a69102ddfaf4a84426e11fdb66716654f4260dc3a1de3ade9fd50e006b8691d3"
            }
          ],
          "anchor": "UD-IQ2_XXS/DeepSeek-V4-Flash-0731-UD-IQ2_XXS-00001-of-00003.gguf",
          "downloadBytes": 90860736928,
          "ramGb": 72,
          "arenaGb": 83.9,
          "vramBesideGb": 11.5,
          "vendor": true
        }
      ],
      "rowBytes": 6880
    },
    {
      "id": "lfm25",
      "title": "LFM2.5-24B-A2B",
      "by": "Liquid AI; quantized by Unsloth and Liquid AI",
      "about": "on the strata-poly engine: one NVIDIA card, Linux or Windows; a 15 GB file, ~20 GB of RAM beside an 8 GB card; four other sizes too, no images",
      "architectures": [
        "lfm2moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q4_K_XL",
          "about": "4-bit experts (Unsloth Dynamic), 5- and 6-bit where they write",
          "repo": "unsloth/LFM2.5-24B-A2B-GGUF",
          "revision": "aacc77834f6aa568c93b4dbd6d295059736be98c",
          "files": [
            {
              "path": "LFM2.5-24B-A2B-UD-Q4_K_XL.gguf",
              "size": 14876901632,
              "sha256": "a235d23638cc5549cb1ff61da7522c8a7e97f056f27093462a1e56f35aba91d8"
            }
          ],
          "anchor": "LFM2.5-24B-A2B-UD-Q4_K_XL.gguf",
          "downloadBytes": 14876901632,
          "ramGb": 20,
          "arenaGb": 14.0,
          "vramBesideGb": 4.1,
          "vendor": true
        },
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit i-quant experts, 4-bit where they write: the least RAM",
          "repo": "unsloth/LFM2.5-24B-A2B-GGUF",
          "revision": "aacc77834f6aa568c93b4dbd6d295059736be98c",
          "files": [
            {
              "path": "LFM2.5-24B-A2B-UD-Q3_K_XL.gguf",
              "size": 10947100928,
              "sha256": "d54834c785c7e265f1cb7375e47aa6f55a0b7cfab75816254c4d2e0c82fd5efc"
            }
          ],
          "anchor": "LFM2.5-24B-A2B-UD-Q3_K_XL.gguf",
          "downloadBytes": 10947100928,
          "ramGb": 16,
          "arenaGb": 10.2,
          "vramBesideGb": 3.9,
          "vendor": true
        },
        {
          "id": "QAD-Q4_0",
          "about": "Liquid AI's 4-bit file, trained for that quantization",
          "repo": "LiquidAI/LFM2.5-24B-A2B-GGUF",
          "revision": "d790f111166905bfb36a81e12a403701ac23a1ca",
          "files": [
            {
              "path": "LFM2.5-24B-A2B-QAD-Q4_0.gguf",
              "size": 13578190880,
              "sha256": "d1c03f73ecaf61017d70419eec9e5dc0b05d50ae26c23d522829b934fbabf8a5"
            }
          ],
          "anchor": "LFM2.5-24B-A2B-QAD-Q4_0.gguf",
          "downloadBytes": 13578190880,
          "ramGb": 18,
          "arenaGb": 12.9,
          "vramBesideGb": 3.8,
          "vendor": true
        },
        {
          "id": "UD-Q6_K_XL",
          "about": "6-bit experts, 8-bit where they write",
          "repo": "unsloth/LFM2.5-24B-A2B-GGUF",
          "revision": "aacc77834f6aa568c93b4dbd6d295059736be98c",
          "files": [
            {
              "path": "LFM2.5-24B-A2B-UD-Q6_K_XL.gguf",
              "size": 21861204224,
              "sha256": "abcb7e21e006eb4c826a2b75fb91c0804db7b20f908a61beeebdbdd07c88f41d"
            }
          ],
          "anchor": "LFM2.5-24B-A2B-UD-Q6_K_XL.gguf",
          "downloadBytes": 21861204224,
          "ramGb": 27,
          "arenaGb": 20.9,
          "vramBesideGb": 4.4,
          "vendor": true
        },
        {
          "id": "Q8_0",
          "about": "8-bit throughout: the closest to the model as trained",
          "repo": "unsloth/LFM2.5-24B-A2B-GGUF",
          "revision": "aacc77834f6aa568c93b4dbd6d295059736be98c",
          "files": [
            {
              "path": "LFM2.5-24B-A2B-Q8_0.gguf",
              "size": 25493733344,
              "sha256": "97cd912b01124793a69ddebc309abbbad7ebb38ac2fb9c2bc55dfc1ad9d1809e"
            }
          ],
          "anchor": "LFM2.5-24B-A2B-Q8_0.gguf",
          "downloadBytes": 25493733344,
          "ramGb": 31,
          "arenaGb": 24.4,
          "vramBesideGb": 4.5,
          "vendor": true
        }
      ],
      "rowBytes": 20480
    },
    {
      "id": "inkling",
      "title": "Inkling 2 Mini",
      "by": "Thinking Machines; quantized by Unsloth and ISTA-DASLab",
      "about": "experimental, on the strata-poly engine: one NVIDIA card, Linux or Windows, or a Mac (beta); AMD cards are not ready (docs/models/inkling.md); reads pictures; a 17.6 GB file, or 11.4 (GSQ-RCO IQ3_S), 13.6 or 9.1 GB",
      "architectures": [
        "inkling2_loop",
        "inkling2"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q4_K_XL",
          "about": "4-bit experts (NVFP4, Unsloth Dynamic), 8-bit where they write, and DFlash2 drafter",
          "repo": "unsloth/Inkling-2-Mini-GGUF",
          "revision": "ea0c79b2ecd73669e774c8519b79bfabfddbc027",
          "files": [
            {
              "path": "Mainline_Support/Inkling-2-Mini-UD-Q4_K_XL.gguf",
              "size": 17629760736,
              "sha256": "e64276656f072e9b2197a61723667cbdb71da66a716ffd966e572c21088f3cd3"
            }
          ],
          "anchor": "Mainline_Support/Inkling-2-Mini-UD-Q4_K_XL.gguf",
          "downloadBytes": 18269108896,
          "ramGb": 21,
          "arenaGb": 15.797846016,
          "vramBesideGb": 3.7,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 639348160,
            "sha256": "3bff75ffeb2d6e0371ba7bd42e30d26a7d98aea681fa44b03b5a20891cfa2c5f"
          },
          "profile": "expert-profile-inkling-mini.txt"
        },
        {
          "id": "IQ3_S",
          "about": "3.5-bit GSQ-RCO mixed quantization (ISTA-DASLab): fits 12/16 GB cards whole, and DFlash2 drafter",
          "repo": "ISTA-DASLab/Inkling-2-Mini-GSQ-RCO-GGUF",
          "revision": "f0da1097633dd7c2f5733e4077cff861be122245",
          "files": [
            {
              "path": "Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf",
              "size": 11425259648,
              "sha256": "8a3515374c3cd9b65a1677b17e805bb1e32df8e98756e5f0d2fe1837d62aa4cb"
            }
          ],
          "anchor": "Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf",
          "downloadBytes": 12064607808,
          "ramGb": 15,
          "arenaGb": 9.523298304,
          "vramBesideGb": 3.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 639348160,
            "sha256": "3bff75ffeb2d6e0371ba7bd42e30d26a7d98aea681fa44b03b5a20891cfa2c5f"
          },
          "profile": "expert-profile-inkling-mini.txt"
        },
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit i-quant and 4-bit experts mixed, and DFlash2 drafter",
          "repo": "unsloth/Inkling-2-Mini-GGUF",
          "revision": "ea0c79b2ecd73669e774c8519b79bfabfddbc027",
          "files": [
            {
              "path": "Mainline_Support/Inkling-2-Mini-UD-Q3_K_XL.gguf",
              "size": 13631779296,
              "sha256": "e2d03e8c92ac21cff0e3309b95f40dfd27d1825184f0d2bc09db249797273639"
            }
          ],
          "anchor": "Mainline_Support/Inkling-2-Mini-UD-Q3_K_XL.gguf",
          "downloadBytes": 14271127456,
          "ramGb": 17,
          "arenaGb": 12.198739968,
          "vramBesideGb": 3.6,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 639348160,
            "sha256": "3bff75ffeb2d6e0371ba7bd42e30d26a7d98aea681fa44b03b5a20891cfa2c5f"
          },
          "profile": "expert-profile-inkling-mini.txt"
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "1- to 2-bit experts: the smallest, and DFlash2 drafter",
          "repo": "unsloth/Inkling-2-Mini-GGUF",
          "revision": "ea0c79b2ecd73669e774c8519b79bfabfddbc027",
          "files": [
            {
              "path": "Mainline_Support/Inkling-2-Mini-UD-Q2_K_XL.gguf",
              "size": 9138716608,
              "sha256": "b42841608ea380ddde5a3f1125081357128a3c71b80d006246de4e31292fc6c1"
            }
          ],
          "anchor": "Mainline_Support/Inkling-2-Mini-UD-Q2_K_XL.gguf",
          "downloadBytes": 9778064768,
          "ramGb": 13,
          "arenaGb": 7.888306176,
          "vramBesideGb": 3.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 639348160,
            "sha256": "3bff75ffeb2d6e0371ba7bd42e30d26a7d98aea681fa44b03b5a20891cfa2c5f"
          },
          "profile": "expert-profile-inkling-mini.txt"
        }
      ],
      "rowBytes": 32768,
      "visionVramGb": 1.3
    },
    {
      "id": "flint",
      "title": "Flint 40B-A2.5B",
      "by": "Recursive; quantized by Unsloth",
      "about": "on the strata-poly engine: one NVIDIA card, Linux or Windows; a 25 GB file, ~29 GB of RAM beside an 8 GB card; three other sizes too, no images",
      "architectures": [
        "flint"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q4_K_XL",
          "about": "4- and 5-bit experts (Unsloth Dynamic)",
          "repo": "unsloth/flint-GGUF",
          "revision": "20468edfc38ab43d6914cc88b08cbecb05d0fc62",
          "files": [
            {
              "path": "flint-UD-Q4_K_XL.gguf",
              "size": 25054688704,
              "sha256": "63c2ecc461ca545134b670c660e76fa20f47240f8d39b6510bfd21c4dd6e072f"
            }
          ],
          "anchor": "flint-UD-Q4_K_XL.gguf",
          "downloadBytes": 25054688704,
          "ramGb": 29,
          "arenaGb": 23.1,
          "vramBesideGb": 4.0,
          "vendor": true
        },
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit i-quant experts, 4-bit where they write: the least RAM",
          "repo": "unsloth/flint-GGUF",
          "revision": "20468edfc38ab43d6914cc88b08cbecb05d0fc62",
          "files": [
            {
              "path": "flint-UD-Q3_K_XL.gguf",
              "size": 18494977472,
              "sha256": "91b8d85ab6ff7fb095d9a972f9afa6f3fa2b9acb642867a079f3e013ea3c350c"
            }
          ],
          "anchor": "flint-UD-Q3_K_XL.gguf",
          "downloadBytes": 18494977472,
          "ramGb": 22,
          "arenaGb": 16.5,
          "vramBesideGb": 3.8,
          "vendor": true
        },
        {
          "id": "UD-Q6_K_XL",
          "about": "6-bit experts, 8-bit where they write",
          "repo": "unsloth/flint-GGUF",
          "revision": "20468edfc38ab43d6914cc88b08cbecb05d0fc62",
          "files": [
            {
              "path": "flint-UD-Q6_K_XL.gguf",
              "size": 36319999424,
              "sha256": "086231093581c67f8bf2964f8b49198889c4f0775b39857ba63b4c37041279c2"
            }
          ],
          "anchor": "flint-UD-Q6_K_XL.gguf",
          "downloadBytes": 36319999424,
          "ramGb": 40,
          "arenaGb": 34.2,
          "vramBesideGb": 4.3,
          "vendor": true
        },
        {
          "id": "Q8_0",
          "about": "8-bit throughout: the closest to the model as trained",
          "repo": "unsloth/flint-GGUF",
          "revision": "20468edfc38ab43d6914cc88b08cbecb05d0fc62",
          "files": [
            {
              "path": "flint-Q8_0.gguf",
              "size": 42301076928,
              "sha256": "5df42b56859c7b5142228005d7d63c327ec9e34c99c72548016d805309a0d284"
            }
          ],
          "anchor": "flint-Q8_0.gguf",
          "downloadBytes": 42301076928,
          "ramGb": 46,
          "arenaGb": 40.2,
          "vramBesideGb": 4.3,
          "vendor": true
        }
      ],
      "rowBytes": 28672
    },
    {
      "id": "kolibri",
      "title": "Kolibri 1",
      "by": "Aleph Alpha; GGUF by Hob-forge",
      "about": "on the strata-poly engine, with the kolibri1 patch: Linux or Windows, one or two NVIDIA cards (run on 32 GB, and on 12 GB under Windows); a 48 GB file, ~52 GB of RAM beside an 8 GB card; two other sizes too, no images",
      "architectures": [
        "kolibri1"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "Q4_K_M",
          "about": "4-bit: Q4_K gate/up, Q6_K down on half the layers",
          "repo": "Hob-forge/Kolibri-1-GGUF",
          "revision": "40eaa5cf6cfca3afaf8b8832bac962652edb0bde",
          "files": [
            {
              "path": "Kolibri-1-Q4_K_M.gguf",
              "size": 47454113472,
              "sha256": "c2ac1301424441ef210b6de50ce25e8ccf69f86494df53d6ba52ed558456062e"
            }
          ],
          "anchor": "Kolibri-1-Q4_K_M.gguf",
          "downloadBytes": 47454113472,
          "ramGb": 52,
          "arenaGb": 45.7,
          "vramBesideGb": 4.1,
          "vendor": true
        },
        {
          "id": "Q2_K",
          "about": "2-bit, the fastest: the least RAM",
          "repo": "Hob-forge/Kolibri-1-GGUF",
          "revision": "40eaa5cf6cfca3afaf8b8832bac962652edb0bde",
          "files": [
            {
              "path": "Kolibri-1-Q2_K.gguf",
              "size": 28634017760,
              "sha256": "de2fac5230621125f0309046175a17f8cc554ee2fc2a199c0e6528f2e4aadd79"
            }
          ],
          "anchor": "Kolibri-1-Q2_K.gguf",
          "downloadBytes": 28634017760,
          "ramGb": 33,
          "arenaGb": 26.9,
          "vramBesideGb": 4.1,
          "vendor": true
        },
        {
          "id": "Q3_K_M",
          "about": "3-bit: the least RAM that still reads well",
          "repo": "Hob-forge/Kolibri-1-GGUF",
          "revision": "40eaa5cf6cfca3afaf8b8832bac962652edb0bde",
          "files": [
            {
              "path": "Kolibri-1-Q3_K_M.gguf",
              "size": 37523996640,
              "sha256": "b797de9cebb5f8b6e12e32a57c76776c83c2c077e6804fa4835aa6ab5e9e79da"
            }
          ],
          "anchor": "Kolibri-1-Q3_K_M.gguf",
          "downloadBytes": 37523996640,
          "ramGb": 42,
          "arenaGb": 35.8,
          "vramBesideGb": 4.1,
          "vendor": true
        }
      ],
      "toolCallRecovery": true,
      "rowBytes": 20480
    },
    {
      "id": "groot",
      "title": "Groot 19B-A3B 261023",
      "by": "GrootTeam; quantized by bartowski",
      "about": "experimental qwen35moe on strata-poly; 3 sizes, 12.5 to 20.2 GB; Q4_K_M text measured on an 8 GB RTX 5060",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "Q4_K_M",
          "about": "4-bit mixed precision; the default, with embedded MTP; text measured on an 8 GB RTX 5060 (peak 7.05 GiB VRAM, 21.8 GiB RAM)",
          "repo": "bartowski/GrootTeam_Groot-19B-A3B-261023-GGUF",
          "revision": "0025df0d03fb385344394f4e5afd73ce47da0680",
          "files": [
            {
              "path": "GrootTeam_Groot-19B-A3B-261023-Q4_K_M.gguf",
              "size": 12484339584,
              "sha256": "c941e12a231b40b8fb9f6ad7f6601878d72db39c2c62aefb185fbe5c7d0c2e29"
            }
          ],
          "anchor": "GrootTeam_Groot-19B-A3B-261023-Q4_K_M.gguf",
          "downloadBytes": 13387161792,
          "ramGb": 17,
          "arenaGb": 9.937354752,
          "vramBesideGb": 4.9,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-GrootTeam_Groot-19B-A3B-261023-bf16.gguf",
            "size": 902822208,
            "sha256": "0140cef0473d63595a030c68b75b2c8d110bb623bb12ae5993c0cfdfb2d2b0a7"
          }
        },
        {
          "id": "Q6_K",
          "about": "6-bit K-quant, with embedded MTP",
          "repo": "bartowski/GrootTeam_Groot-19B-A3B-261023-GGUF",
          "revision": "0025df0d03fb385344394f4e5afd73ce47da0680",
          "files": [
            {
              "path": "GrootTeam_Groot-19B-A3B-261023-Q6_K.gguf",
              "size": 16791324544,
              "sha256": "f784a74600c6a2986006909330aed5eeb1b931893c84505077f2595ad8e861fc"
            }
          ],
          "anchor": "GrootTeam_Groot-19B-A3B-261023-Q6_K.gguf",
          "downloadBytes": 17694146752,
          "ramGb": 21,
          "arenaGb": 14.121172992,
          "vramBesideGb": 5.0,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-GrootTeam_Groot-19B-A3B-261023-bf16.gguf",
            "size": 902822208,
            "sha256": "0140cef0473d63595a030c68b75b2c8d110bb623bb12ae5993c0cfdfb2d2b0a7"
          }
        },
        {
          "id": "Q8_0",
          "about": "8-bit throughout, the largest and highest quality, including MTP",
          "repo": "bartowski/GrootTeam_Groot-19B-A3B-261023-GGUF",
          "revision": "0025df0d03fb385344394f4e5afd73ce47da0680",
          "files": [
            {
              "path": "GrootTeam_Groot-19B-A3B-261023-Q8_0.gguf",
              "size": 20230129536,
              "sha256": "7e414a5e4dbb5aa3074a69b36104b2c8cdc188432527956a6ed9c916906a1882"
            }
          ],
          "anchor": "GrootTeam_Groot-19B-A3B-261023-Q8_0.gguf",
          "downloadBytes": 21132951744,
          "ramGb": 24,
          "arenaGb": 17.540579328,
          "vramBesideGb": 5.0,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-GrootTeam_Groot-19B-A3B-261023-bf16.gguf",
            "size": 902822208,
            "sha256": "0140cef0473d63595a030c68b75b2c8d110bb623bb12ae5993c0cfdfb2d2b0a7"
          }
        }
      ],
      "rowBytes": 22528,
      "visionVramGb": 1.6
    },
    {
      "id": "qwen36",
      "title": "Qwen3.6-35B-A3B",
      "by": "Qwen; quantized by Unsloth",
      "about": "on the strata-poly engine: one NVIDIA card, Linux or Windows; a 17 GB file, ~21 GB of RAM beside an 8 GB card; a smaller and a larger size too",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q3_K_M",
          "about": "3-bit experts (Unsloth Dynamic), its draft block in the file",
          "repo": "unsloth/Qwen3.6-35B-A3B-MTP-GGUF",
          "revision": "5bc3e238d916f48a861bac2f8a1990a0e9b7e98d",
          "files": [
            {
              "path": "Qwen3.6-35B-A3B-UD-Q3_K_M.gguf",
              "size": 17104402720,
              "sha256": "8966dd0cd8c543c4228490a2a8b0e0814fc4f1e6a8e199ceed4de6754ae7b8e1"
            }
          ],
          "anchor": "Qwen3.6-35B-A3B-UD-Q3_K_M.gguf",
          "downloadBytes": 18003686304,
          "ramGb": 21,
          "arenaGb": 14.6,
          "vramBesideGb": 4.8,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 899283584,
            "sha256": "71f3cbc1f7cc0f30d09d41cfa924c0060827ebc33bf15ace7e86661e856f0160"
          }
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "2- and 3-bit i-quant experts (Unsloth Dynamic): the least RAM",
          "repo": "unsloth/Qwen3.6-35B-A3B-MTP-GGUF",
          "revision": "5bc3e238d916f48a861bac2f8a1990a0e9b7e98d",
          "files": [
            {
              "path": "Qwen3.6-35B-A3B-UD-Q2_K_XL.gguf",
              "size": 12574128416,
              "sha256": "ed7cda7e38985b4fcff76475865135039641d2bfbac3c169df15ca770f37fb0c"
            }
          ],
          "anchor": "Qwen3.6-35B-A3B-UD-Q2_K_XL.gguf",
          "downloadBytes": 13473412000,
          "ramGb": 17,
          "arenaGb": 10.8,
          "vramBesideGb": 4.2,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 899283584,
            "sha256": "71f3cbc1f7cc0f30d09d41cfa924c0060827ebc33bf15ace7e86661e856f0160"
          }
        },
        {
          "id": "UD-Q4_K_M",
          "about": "4-bit experts (Unsloth Dynamic), 5- and 6-bit where they write",
          "repo": "unsloth/Qwen3.6-35B-A3B-MTP-GGUF",
          "revision": "5bc3e238d916f48a861bac2f8a1990a0e9b7e98d",
          "files": [
            {
              "path": "Qwen3.6-35B-A3B-UD-Q4_K_M.gguf",
              "size": 22663387424,
              "sha256": "0b21525e972670ed59e1812e170b27c26355381f0656ecc4e25617ece7dac58b"
            }
          ],
          "anchor": "Qwen3.6-35B-A3B-UD-Q4_K_M.gguf",
          "downloadBytes": 23562671008,
          "ramGb": 27,
          "arenaGb": 20.1,
          "vramBesideGb": 4.7,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 899283584,
            "sha256": "71f3cbc1f7cc0f30d09d41cfa924c0060827ebc33bf15ace7e86661e856f0160"
          }
        }
      ],
      "tailSkip": 6,
      "rowBytes": 26624,
      "visionVramGb": 1.6
    },
    {
      "id": "clover",
      "title": "Clover-35B-A3B-Preview",
      "by": "DiffuSpace; quantized by maternion and IsValorum",
      "about": "on the strata-poly engine: one NVIDIA card, Linux or Windows; a 17 GB file, ~20 GB of RAM beside an 8 GB card; a smaller and a larger size too, no images",
      "architectures": [
        "clover_moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "Q3_K_M",
          "about": "3-bit experts, 4- and 5-bit where they write",
          "repo": "maternion/Clover-35B-A3B-Preview-GGUF",
          "revision": "2077d69015d943d8a82fa80bf39b36cf080cd520",
          "files": [
            {
              "path": "Diffuspace-Clover-35B-A3B-Preview-Q3_K_M.gguf",
              "size": 16767725024,
              "sha256": "0111b1c86fe647064e2bb3606da63d80f991d8ff56cdb994134a1632439e15a2"
            }
          ],
          "anchor": "Diffuspace-Clover-35B-A3B-Preview-Q3_K_M.gguf",
          "downloadBytes": 16767725024,
          "ramGb": 20,
          "arenaGb": 15.3,
          "vramBesideGb": 3.4,
          "vendor": true
        },
        {
          "id": "APEX-I-NANOPLUS",
          "about": "2- and 3-bit experts (APEX): the least RAM",
          "repo": "IsValorum/Clover-35B-A3B-Preview-APEX-I-NanoPlus-V2.1-GGUF",
          "revision": "d22b8db8efc6dfe15df84264e2fae26fafe530bb",
          "files": [
            {
              "path": "Clover-35B-A3B-Preview.APEX-I-NanoPlus-V2.1.gguf",
              "size": 12557370304,
              "sha256": "30e7ee2268128b662dc0514067faae3abb0609a55f087b1ad0465ea71fe50fce"
            }
          ],
          "anchor": "Clover-35B-A3B-Preview.APEX-I-NanoPlus-V2.1.gguf",
          "downloadBytes": 12557370304,
          "ramGb": 16,
          "arenaGb": 10.8,
          "vramBesideGb": 3.6,
          "vendor": true
        },
        {
          "id": "Q4_K_M",
          "about": "4-bit experts, 6-bit where they write",
          "repo": "maternion/Clover-35B-A3B-Preview-GGUF",
          "revision": "2077d69015d943d8a82fa80bf39b36cf080cd520",
          "files": [
            {
              "path": "Diffuspace-Clover-35B-A3B-Preview-Q4_K_M.gguf",
              "size": 21169718752,
              "sha256": "fe113ac0eecfe5aba6103d23a52e71f593034e2aa326afe5af6c4be4d842f58f"
            }
          ],
          "anchor": "Diffuspace-Clover-35B-A3B-Preview-Q4_K_M.gguf",
          "downloadBytes": 21169718752,
          "ramGb": 25,
          "arenaGb": 19.5,
          "vramBesideGb": 3.5,
          "vendor": true
        }
      ],
      "rowBytes": 20480
    },
    {
      "id": "ornith",
      "title": "Ornith 1.5 35B-A3B",
      "by": "ornith-ai; APEX quantization by mudler",
      "about": "Qwen3.6-35B-A3B's architecture, other weights; a 17 GB file, ~22 GB of RAM beside an 8 GB card; a smaller and a larger size too",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "APEX-I-COMPACT",
          "about": "3- and 4-bit K-quant experts (APEX), its draft block in the file",
          "repo": "mudler/Ornith-1.5-35B-A3B-APEX-MTP-GGUF",
          "revision": "4c326713c52d13fdb40983a2a09a46cca8e88739",
          "files": [
            {
              "path": "Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf",
              "size": 17437861408,
              "sha256": "67e6cdff678e67180d3cd4eef55277277563319057de287b8855c4d1fbff4165"
            }
          ],
          "anchor": "Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf",
          "downloadBytes": 18337144608,
          "ramGb": 22,
          "arenaGb": 15.8,
          "vramBesideGb": 4.2,
          "vendor": true,
          "mmproj": {
            "path": "mmproj.gguf",
            "size": 899283200,
            "sha256": "e277123529451fbcff6d880ad5bd7ada999f9d5e6339ba3639d06c5cef4763b1"
          }
        },
        {
          "id": "APEX-I-MINI",
          "about": "2- and 3-bit experts (APEX): the least RAM",
          "repo": "mudler/Ornith-1.5-35B-A3B-APEX-MTP-GGUF",
          "revision": "4c326713c52d13fdb40983a2a09a46cca8e88739",
          "files": [
            {
              "path": "Ornith-1.5-35B-A3B-APEX-MTP-I-Mini.gguf",
              "size": 14366220832,
              "sha256": "09c342594abf0cb0cda9e899977956b61e37da79b5e5ffbe77874512dbe78148"
            }
          ],
          "anchor": "Ornith-1.5-35B-A3B-APEX-MTP-I-Mini.gguf",
          "downloadBytes": 15265504032,
          "ramGb": 18,
          "arenaGb": 12.9,
          "vramBesideGb": 3.9,
          "vendor": true,
          "mmproj": {
            "path": "mmproj.gguf",
            "size": 899283200,
            "sha256": "e277123529451fbcff6d880ad5bd7ada999f9d5e6339ba3639d06c5cef4763b1"
          }
        },
        {
          "id": "APEX-I-QUALITY",
          "about": "4- to 6-bit experts (APEX)",
          "repo": "mudler/Ornith-1.5-35B-A3B-APEX-MTP-GGUF",
          "revision": "4c326713c52d13fdb40983a2a09a46cca8e88739",
          "files": [
            {
              "path": "Ornith-1.5-35B-A3B-APEX-MTP-I-Quality.gguf",
              "size": 23718411808,
              "sha256": "2cedb760ebafb9f4943b4eac92628306110fc04eeea45dae2e1396aad626e691"
            }
          ],
          "anchor": "Ornith-1.5-35B-A3B-APEX-MTP-I-Quality.gguf",
          "downloadBytes": 24617695008,
          "ramGb": 28,
          "arenaGb": 21.6,
          "vramBesideGb": 4.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj.gguf",
            "size": 899283200,
            "sha256": "e277123529451fbcff6d880ad5bd7ada999f9d5e6339ba3639d06c5cef4763b1"
          }
        }
      ],
      "rowBytes": 26624,
      "visionVramGb": 1.6
    },
    {
      "id": "gemma4",
      "title": "Gemma 4 26B-A4B",
      "by": "Google; quantized by Unsloth",
      "about": "on the strata-poly engine too; a 13 GB file, ~18 GB of RAM beside an 8 GB card; a smaller and a larger size too",
      "architectures": [
        "gemma4"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q3_K_M",
          "about": "3-bit experts (Unsloth Dynamic), and Google's draft model for it",
          "repo": "unsloth/gemma-4-26B-A4B-it-GGUF",
          "revision": "c099eb48e663fd284577b04978a94ffccb261841",
          "files": [
            {
              "path": "gemma-4-26B-A4B-it-UD-Q3_K_M.gguf",
              "size": 12728497888,
              "sha256": "811882f6df81c8ea204a5d382f196d6bd601245091786912d4c70df41cdfa052"
            }
          ],
          "anchor": "gemma-4-26B-A4B-it-UD-Q3_K_M.gguf",
          "downloadBytes": 13921556672,
          "ramGb": 18,
          "arenaGb": 10.3,
          "vramBesideGb": 5.8,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 1193058784,
            "sha256": "418a6d8723067cd712235facbbc5cba6c8fbbd413fc1292d2aace5a027d5a42f"
          }
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "2-bit i-quant experts (Unsloth Dynamic): the least RAM; the same draft model",
          "repo": "unsloth/gemma-4-26B-A4B-it-GGUF",
          "revision": "c099eb48e663fd284577b04978a94ffccb261841",
          "files": [
            {
              "path": "gemma-4-26B-A4B-it-UD-Q2_K_XL.gguf",
              "size": 10546934240,
              "sha256": "2a1d26dfe6ea00a467940a5728316af6edb366bbdba950d65b85d232392fb658"
            }
          ],
          "anchor": "gemma-4-26B-A4B-it-UD-Q2_K_XL.gguf",
          "downloadBytes": 11739993024,
          "ramGb": 15,
          "arenaGb": 8.7,
          "vramBesideGb": 4.6,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 1193058784,
            "sha256": "418a6d8723067cd712235facbbc5cba6c8fbbd413fc1292d2aace5a027d5a42f"
          }
        },
        {
          "id": "UD-Q4_K_M",
          "about": "4- and 5-bit experts (Unsloth Dynamic); the same draft model",
          "repo": "unsloth/gemma-4-26B-A4B-it-GGUF",
          "revision": "c099eb48e663fd284577b04978a94ffccb261841",
          "files": [
            {
              "path": "gemma-4-26B-A4B-it-UD-Q4_K_M.gguf",
              "size": 16947541728,
              "sha256": "f2c28b3dc4776931ac6f879e11f203dec637ea0f14267a86ec8f6165f63f293f"
            }
          ],
          "anchor": "gemma-4-26B-A4B-it-UD-Q4_K_M.gguf",
          "downloadBytes": 18140600512,
          "ramGb": 21,
          "arenaGb": 14.3,
          "vramBesideGb": 5.3,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 1193058784,
            "sha256": "418a6d8723067cd712235facbbc5cba6c8fbbd413fc1292d2aace5a027d5a42f"
          }
        },
        {
          "id": "QAT-UD-Q4_K_XL",
          "about": "Google's QAT weights, 4-bit (Unsloth Dynamic), with their own draft model",
          "repo": "unsloth/gemma-4-26B-A4B-it-qat-GGUF",
          "revision": "7b92b5b28818151e8669af2e45e88d6086f490dd",
          "files": [
            {
              "path": "gemma-4-26B-A4B-it-qat-UD-Q4_K_XL.gguf",
              "size": 14249047104,
              "sha256": "a7c5bc715f5ff8e99a3e8901ce7d2b42b402c669bf24f7c5250747633d0f5891"
            }
          ],
          "anchor": "gemma-4-26B-A4B-it-qat-UD-Q4_K_XL.gguf",
          "downloadBytes": 15442105888,
          "ramGb": 19,
          "arenaGb": 12.8,
          "vramBesideGb": 4.1,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 1193058784,
            "sha256": "418a6d8723067cd712235facbbc5cba6c8fbbd413fc1292d2aace5a027d5a42f"
          }
        }
      ],
      "rowBytes": 28672,
      "visionVramGb": 2.4
    },
    {
      "id": "tiel",
      "title": "Tiel Coder 35B-A3B",
      "by": "peculiar-ragdoll, from ornith-ai's Ornith 1.5",
      "about": "Ornith 1.5 quantized for coding, with the Sharp chat template; a 17 GB file, ~21 GB of RAM beside an 8 GB card; a smaller and a larger size too",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit i-quant experts, 4-bit where they write; its draft block in the file",
          "repo": "peculiar-ragdoll/Tiel-Coder-35B-A3B-GGUF-MTP",
          "revision": "bbe9e566f39e4fc9652ac66b71968289a03c520a",
          "files": [
            {
              "path": "Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf",
              "size": 17234935648,
              "sha256": "46b8fbeba6e888c9a101e49cc717baa9bb8dfa0d203ec7b3185288159543ec14"
            }
          ],
          "anchor": "Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf",
          "downloadBytes": 18137757664,
          "ramGb": 21,
          "arenaGb": 14.6,
          "vramBesideGb": 4.7,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822016,
            "sha256": "d9ce31026d1cb1f3f8d5152e2e2a014d9d2b302b6c93a7dc07bb0a0487f52837"
          }
        },
        {
          "id": "UD-IQ3_XXS",
          "about": "2-bit i-quant experts, 3-bit where they write: the least RAM",
          "repo": "peculiar-ragdoll/Tiel-Coder-35B-A3B-GGUF-MTP",
          "revision": "bbe9e566f39e4fc9652ac66b71968289a03c520a",
          "files": [
            {
              "path": "Tiel-Coder-35B-A3B-MTP-UD-IQ3_XXS.gguf",
              "size": 13600579424,
              "sha256": "a4d8ffc7f030466c67db289543871a8f9e6d5340241b300c09fbaf16642273ca"
            }
          ],
          "anchor": "Tiel-Coder-35B-A3B-MTP-UD-IQ3_XXS.gguf",
          "downloadBytes": 14503401440,
          "ramGb": 18,
          "arenaGb": 11.5,
          "vramBesideGb": 4.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822016,
            "sha256": "d9ce31026d1cb1f3f8d5152e2e2a014d9d2b302b6c93a7dc07bb0a0487f52837"
          }
        },
        {
          "id": "UD-Q4_K_XL",
          "about": "4-bit experts, 5- and 6-bit where they write",
          "repo": "peculiar-ragdoll/Tiel-Coder-35B-A3B-GGUF-MTP",
          "revision": "bbe9e566f39e4fc9652ac66b71968289a03c520a",
          "files": [
            {
              "path": "Tiel-Coder-35B-A3B-MTP-UD-Q4_K_XL.gguf",
              "size": 22749880160,
              "sha256": "54f46c4ce544c225122b0f066c2336f10404be7bc53b0cc94d1dbbc5e826bdc1"
            }
          ],
          "anchor": "Tiel-Coder-35B-A3B-MTP-UD-Q4_K_XL.gguf",
          "downloadBytes": 23652702176,
          "ramGb": 27,
          "arenaGb": 20.0,
          "vramBesideGb": 4.8,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822016,
            "sha256": "d9ce31026d1cb1f3f8d5152e2e2a014d9d2b302b6c93a7dc07bb0a0487f52837"
          }
        }
      ],
      "rowBytes": 26624,
      "visionVramGb": 1.6
    },
    {
      "id": "minicpmv",
      "title": "MiniCPM-V 4.7 35B-A3B",
      "by": "OpenBMB",
      "about": "Qwen3.6-35B-A3B's architecture, OpenBMB's weights, and it reads pictures too; a 22 GB file, ~25 GB of RAM beside an 8 GB card; a smaller and a larger size too",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "Q4_K_M",
          "about": "4-bit experts (K-quant), 5- and 6-bit where they write",
          "repo": "openbmb/MiniCPM-V-4.7-35B-A3B-gguf",
          "revision": "77f6d8cb08b2b115ce27d2e2ac1359e126921689",
          "files": [
            {
              "path": "MiniCPM-V-4_7-35B-A3B-Q4_K_M.gguf",
              "size": 21166255040,
              "sha256": "c729ae6c7bb16dd5b362cdb925c7fb09d744c95601f62b0f45ce51efb55bfe95"
            }
          ],
          "anchor": "MiniCPM-V-4_7-35B-A3B-Q4_K_M.gguf",
          "downloadBytes": 22285830880,
          "ramGb": 25,
          "arenaGb": 19.5,
          "vramBesideGb": 3.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-model-f16.gguf",
            "size": 1119575840,
            "sha256": "bff3b688e14c300eca273092c37c50a0ddfcc2054e079af1a0480edeed5d20f1"
          }
        },
        {
          "id": "mix_q3gud_im",
          "about": "3- and 4-bit experts (imatrix mix): the least RAM",
          "repo": "openbmb/MiniCPM-V-4.7-35B-A3B-gguf",
          "revision": "77f6d8cb08b2b115ce27d2e2ac1359e126921689",
          "files": [
            {
              "path": "MiniCPM-V-4_7-35B-A3B-mix_q3gud_im.gguf",
              "size": 15503944928,
              "sha256": "6bfeefbfc723ab6fe557fcea28b31253e14128efe8d8d5774e3256a547b3a946"
            }
          ],
          "anchor": "MiniCPM-V-4_7-35B-A3B-mix_q3gud_im.gguf",
          "downloadBytes": 16623520768,
          "ramGb": 19,
          "arenaGb": 13.8,
          "vramBesideGb": 3.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-model-f16.gguf",
            "size": 1119575840,
            "sha256": "bff3b688e14c300eca273092c37c50a0ddfcc2054e079af1a0480edeed5d20f1"
          }
        },
        {
          "id": "Q6_K",
          "about": "6-bit experts (K-quant)",
          "repo": "openbmb/MiniCPM-V-4.7-35B-A3B-gguf",
          "revision": "77f6d8cb08b2b115ce27d2e2ac1359e126921689",
          "files": [
            {
              "path": "MiniCPM-V-4_7-35B-A3B-Q6_K.gguf",
              "size": 28513556672,
              "sha256": "159ce7d2fe4aab95233096ad007c23d86d99dd6c4a20d3f7c31e990d09aa71b7"
            }
          ],
          "anchor": "MiniCPM-V-4_7-35B-A3B-Q6_K.gguf",
          "downloadBytes": 29633132512,
          "ramGb": 31,
          "arenaGb": 26.4,
          "vramBesideGb": 3.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-model-f16.gguf",
            "size": 1119575840,
            "sha256": "bff3b688e14c300eca273092c37c50a0ddfcc2054e079af1a0480edeed5d20f1"
          }
        }
      ],
      "rowBytes": 26624,
      "visionVramGb": 2.0
    },
    {
      "id": "ornith122",
      "title": "Ornith 1.5 122B",
      "by": "ornith-ai; quantized by Unsloth",
      "about": "on the strata-poly engine: one NVIDIA card, Linux or Windows; a 60 GB file, ~47 GB of RAM beside a 24 GB card; 5 sizes, images",
      "architectures": [
        "qwen35moe"
      ],
      "layout": {
        "kind": "gguf-inplace"
      },
      "models": [
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit i-quant experts, 4-bit where they write: the daily choice",
          "repo": "unsloth/Ornith-1.5-122B-GGUF",
          "revision": "3842d003341507c216295c6f28dfcd30349925c6",
          "files": [
            {
              "path": "UD-Q3_K_XL/Ornith-1.5-122B-UD-Q3_K_XL-00001-of-00003.gguf",
              "size": 10942929,
              "sha256": "d8a23c487741fdac7026e10013fa8e320502cf01048a2333b2db8ba2a9f74fe5"
            },
            {
              "path": "UD-Q3_K_XL/Ornith-1.5-122B-UD-Q3_K_XL-00002-of-00003.gguf",
              "size": 49791670080,
              "sha256": "95f76e67ffc49e2b0b4a4dfe5c42269b4b275ecf9e3696f599f3eeac92180323"
            },
            {
              "path": "UD-Q3_K_XL/Ornith-1.5-122B-UD-Q3_K_XL-00003-of-00003.gguf",
              "size": 9958641536,
              "sha256": "1c4b52bbb1d45a21b5b7927429a5c80f264c688f2d14ed50ba0b6da0260d4028"
            }
          ],
          "anchor": "UD-Q3_K_XL/Ornith-1.5-122B-UD-Q3_K_XL-00001-of-00003.gguf",
          "downloadBytes": 60669979089,
          "ramGb": 47,
          "arenaGb": 53.3,
          "vramBesideGb": 8.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "2-bit i-quant experts (Unsloth Dynamic): the least RAM",
          "repo": "unsloth/Ornith-1.5-122B-GGUF",
          "revision": "3842d003341507c216295c6f28dfcd30349925c6",
          "files": [
            {
              "path": "Ornith-1.5-122B-UD-Q2_K_XL.gguf",
              "size": 44533952768,
              "sha256": "93fb32cfb1c31b34df426b4a41d961bdaffcddbbd217d850262136cf3689ba66"
            }
          ],
          "anchor": "Ornith-1.5-122B-UD-Q2_K_XL.gguf",
          "downloadBytes": 45442677312,
          "ramGb": 32,
          "arenaGb": 38.5,
          "vramBesideGb": 8.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        },
        {
          "id": "UD-IQ3_XXS",
          "about": "2- and 3-bit i-quant experts: less RAM than UD-Q3_K_XL",
          "repo": "unsloth/Ornith-1.5-122B-GGUF",
          "revision": "3842d003341507c216295c6f28dfcd30349925c6",
          "files": [
            {
              "path": "Ornith-1.5-122B-UD-IQ3_XXS.gguf",
              "size": 49515667712,
              "sha256": "027a9a480e8bcc6079fcf834e368467a169953561fb4b98dc9528d6185c8a438"
            }
          ],
          "anchor": "Ornith-1.5-122B-UD-IQ3_XXS.gguf",
          "downloadBytes": 50424392256,
          "ramGb": 37,
          "arenaGb": 43.2,
          "vramBesideGb": 8.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        },
        {
          "id": "UD-Q4_K_XL",
          "about": "4-bit experts (Unsloth Dynamic), 5- and 6-bit where they write",
          "repo": "unsloth/Ornith-1.5-122B-GGUF",
          "revision": "3842d003341507c216295c6f28dfcd30349925c6",
          "files": [
            {
              "path": "UD-Q4_K_XL/Ornith-1.5-122B-UD-Q4_K_XL-00001-of-00003.gguf",
              "size": 10942929,
              "sha256": "7159d31a6a6ce5528500b490880383844c3c9b21fcdaad94e66c9e65233ff359"
            },
            {
              "path": "UD-Q4_K_XL/Ornith-1.5-122B-UD-Q4_K_XL-00002-of-00003.gguf",
              "size": 49971099680,
              "sha256": "e66952128394bb4c75554c7e10a12a8b63dd1c7f049d876a02885a946e30c1c3"
            },
            {
              "path": "UD-Q4_K_XL/Ornith-1.5-122B-UD-Q4_K_XL-00003-of-00003.gguf",
              "size": 29731729056,
              "sha256": "21325ec18a9e3210eeffada0fc327a25a79171918f1d04f8f0a06b61866ac9ba"
            }
          ],
          "anchor": "UD-Q4_K_XL/Ornith-1.5-122B-UD-Q4_K_XL-00001-of-00003.gguf",
          "downloadBytes": 80622496209,
          "ramGb": 66,
          "arenaGb": 73.0,
          "vramBesideGb": 8.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        },
        {
          "id": "Q8_0",
          "about": "8-bit throughout: the closest to the model as trained",
          "repo": "unsloth/Ornith-1.5-122B-GGUF",
          "revision": "3842d003341507c216295c6f28dfcd30349925c6",
          "files": [
            {
              "path": "Q8_0/Ornith-1.5-122B-Q8_0-00001-of-00004.gguf",
              "size": 10942929,
              "sha256": "e9dbc5401757506c6bbb04dba3bf65decc6435aaf0733f1e95cc58a9332166fc"
            },
            {
              "path": "Q8_0/Ornith-1.5-122B-Q8_0-00002-of-00004.gguf",
              "size": 49855668288,
              "sha256": "c1ea340f63c932895417f7c2e7c4967b4b56f3e5a3f981242d0482c662aae2b8"
            },
            {
              "path": "Q8_0/Ornith-1.5-122B-Q8_0-00003-of-00004.gguf",
              "size": 49903347168,
              "sha256": "644c26a3d8cab405186ef545e4071b433a23c2a359e45434c822d9c48884eb4c"
            },
            {
              "path": "Q8_0/Ornith-1.5-122B-Q8_0-00004-of-00004.gguf",
              "size": 32785752352,
              "sha256": "43bdc1b0cb764b5531d320816fb6004245256a414bfd55f1fdb69e3db42eaa57"
            }
          ],
          "anchor": "Q8_0/Ornith-1.5-122B-Q8_0-00001-of-00004.gguf",
          "downloadBytes": 133464435281,
          "ramGb": 119,
          "arenaGb": 125.8,
          "vramBesideGb": 8.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        }
      ],
      "rowBytes": 26624,
      "visionVramGb": 1.6
    },
    {
      "id": "qwen4",
      "title": "Qwen4-35B-A3B",
      "by": "Qwen; Dynamic GGUFs by Unsloth",
      "about": "35B mixture-of-experts (3B active, 256 experts top-8, 40 layers + PLE n-gram table) on the strata-poly engine; fits 16-48 GB PCs with compact thinking and tool calling",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "UD-IQ2_XS",
          "about": "~2-bit i-quant (Unsloth Dynamic), smallest; fits 16 GB RAM PCs",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-IQ2_XS/Qwen4-35B-A3B-UD-IQ2_XS-00001-of-00002.gguf",
              "size": 12954108000,
              "sha256": "790e2aa968be66f52fd0a0c0d34d41f7f4c1695e63bdb6e72212027076a2b155"
            },
            {
              "path": "UD-IQ2_XS/Qwen4-35B-A3B-UD-IQ2_XS-00002-of-00002.gguf",
              "size": 11520258240,
              "sha256": "419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4"
            }
          ],
          "anchor": "UD-IQ2_XS/Qwen4-35B-A3B-UD-IQ2_XS-00001-of-00002.gguf",
          "downloadBytes": 25377188384,
          "ramGb": 16,
          "arenaGb": 10.18,
          "vramBesideGb": 4.0,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "2-3-bit i-quant (Unsloth Dynamic), good balance for 20-24 GB RAM",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-Q2_K_XL/Qwen4-35B-A3B-UD-Q2_K_XL-00001-of-00002.gguf",
              "size": 16161538144,
              "sha256": "f24fad17c2c44302e95b501338790ab60b71da283e91460c4222a420cf01d406"
            },
            {
              "path": "UD-Q2_K_XL/Qwen4-35B-A3B-UD-Q2_K_XL-00002-of-00002.gguf",
              "size": 11520258240,
              "sha256": "419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4"
            }
          ],
          "anchor": "UD-Q2_K_XL/Qwen4-35B-A3B-UD-Q2_K_XL-00001-of-00002.gguf",
          "downloadBytes": 28584618528,
          "ramGb": 20,
          "arenaGb": 13.27,
          "vramBesideGb": 4.2,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-Q3_K_XL",
          "about": "3-4-bit mixed (Unsloth Dynamic), strong quality for 24-32 GB RAM",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-Q3_K_XL/Qwen4-35B-A3B-UD-Q3_K_XL-00001-of-00002.gguf",
              "size": 19360743520,
              "sha256": "8f74f0d5a9dda914c5dc2046249002d529cdbb84155559514921779d68b61810"
            },
            {
              "path": "UD-Q3_K_XL/Qwen4-35B-A3B-UD-Q3_K_XL-00002-of-00002.gguf",
              "size": 11520258240,
              "sha256": "419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4"
            }
          ],
          "anchor": "UD-Q3_K_XL/Qwen4-35B-A3B-UD-Q3_K_XL-00001-of-00002.gguf",
          "downloadBytes": 31783823904,
          "ramGb": 24,
          "arenaGb": 16.14,
          "vramBesideGb": 4.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-IQ4_XS",
          "about": "~4-bit i-quant/K-quant mix (Unsloth Dynamic), compact 4-bit",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-IQ4_XS/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf",
              "size": 20516282464,
              "sha256": "9ac1d6d207656af457571f7acd06896f0af1a71c40cd14ea1c99d2c1d2bd1832"
            },
            {
              "path": "UD-IQ4_XS/Qwen4-35B-A3B-UD-IQ4_XS-00002-of-00002.gguf",
              "size": 11520258240,
              "sha256": "419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4"
            }
          ],
          "anchor": "UD-IQ4_XS/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf",
          "downloadBytes": 32939362848,
          "ramGb": 24,
          "arenaGb": 17.45,
          "vramBesideGb": 4.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-Q4_K_XL",
          "about": "4-6-bit K-quant (Unsloth Dynamic), recommended for 32+ GB RAM",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-Q4_K_XL/Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf",
              "size": 24719106144,
              "sha256": "df7f699db92f4950ec820c89925eb40d912ea6a4c3f0388610b37ffe8a9421e6"
            },
            {
              "path": "UD-Q4_K_XL/Qwen4-35B-A3B-UD-Q4_K_XL-00002-of-00002.gguf",
              "size": 11520258240,
              "sha256": "419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4"
            }
          ],
          "anchor": "UD-Q4_K_XL/Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf",
          "downloadBytes": 37142186528,
          "ramGb": 32,
          "arenaGb": 21.39,
          "vramBesideGb": 4.8,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-Q6_K_XL",
          "about": "6-bit K-quant experts with Q8_0 PLE table, near-lossless",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-Q6_K_XL/Qwen4-35B-A3B-UD-Q6_K_XL-00001-of-00002.gguf",
              "size": 30450999392,
              "sha256": "106ea147064cf7844dd3c078c294542cdf71280bb71cd9fed33a3cfebbf41f33"
            },
            {
              "path": "UD-Q6_K_XL/Qwen4-35B-A3B-UD-Q6_K_XL-00002-of-00002.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "UD-Q6_K_XL/Qwen4-35B-A3B-UD-Q6_K_XL-00001-of-00002.gguf",
          "downloadBytes": 53114309152,
          "ramGb": 40,
          "arenaGb": 26.42,
          "vramBesideGb": 5.2,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        },
        {
          "id": "UD-Q8_K_XL",
          "about": "8-bit reference quality (Q8_0 experts + Q8_0 PLE table)",
          "repo": "unsloth/Qwen4-35B-A3B-GGUF",
          "revision": "3260a77d6f04ad2a5b227b1915b6a1d148140fad",
          "files": [
            {
              "path": "UD-Q8_K_XL/Qwen4-35B-A3B-UD-Q8_K_XL-00001-of-00002.gguf",
              "size": 40530169952,
              "sha256": "30782cc438e6bf541166a1794252426276413fcb038ad1acd742ebc543011ee8"
            },
            {
              "path": "UD-Q8_K_XL/Qwen4-35B-A3B-UD-Q8_K_XL-00002-of-00002.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "UD-Q8_K_XL/Qwen4-35B-A3B-UD-Q8_K_XL-00001-of-00002.gguf",
          "downloadBytes": 63193479712,
          "ramGb": 48,
          "arenaGb": 34.23,
          "vramBesideGb": 6.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        }
      ],
      "license": "Apache 2.0: https://huggingface.co/Qwen/Qwen4-35B-A3B",
      "visionVramGb": 1.6
    },
    {
      "id": "qwen4-gsq",
      "title": "Qwen4-35B-A3B GSQ-RCO",
      "by": "ISTA-DASLab",
      "about": "35B mixture-of-experts (3B active, 40 layers + PLE n-gram table) in ISTA-DASLab's 2-3 bit GSQ-RCO builds; one model file plus a 21.8 GB n-gram table shared by every size",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "IQ2_S",
          "about": "2.75 bits per weight, the smallest; 13.4 GB model file",
          "repo": "ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF",
          "revision": "5ad37d0645bfce69cab202c1077fad1243e25bed",
          "files": [
            {
              "path": "Qwen4-35B-A3B-GSQ-RCO-IQ2_S-00001-of-00002.gguf",
              "size": 13386391840,
              "sha256": "d7d93422aa6c6dc9b98aec2e641f4d623c01345e51a7252056694c794e09af11"
            },
            {
              "path": "ngram/Qwen4-35B-A3B-ngram-Q8_0.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "Qwen4-35B-A3B-GSQ-RCO-IQ2_S-00001-of-00002.gguf",
          "downloadBytes": 36049701504,
          "ramGb": 16,
          "arenaGb": 10.08,
          "vramBesideGb": 4.0,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen4-35B-A3B-BF16.gguf",
            "size": 902822048,
            "sha256": "93d26db1c905ea7fe0635cd85ff7622c477b94dc5d6fbe3f9926a14ad123d69a"
          }
        },
        {
          "id": "Q2_K_XL",
          "about": "3.00 bits per weight, a little more headroom for 8-12 GB cards",
          "repo": "ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF",
          "revision": "5ad37d0645bfce69cab202c1077fad1243e25bed",
          "files": [
            {
              "path": "Qwen4-35B-A3B-GSQ-RCO-Q2_K_XL-00001-of-00002.gguf",
              "size": 14462927136,
              "sha256": "a8b4b6a39d44fb17547b1fecf2882d59cd9b49de3c2c67ac666c2cbccfc28de8"
            },
            {
              "path": "ngram/Qwen4-35B-A3B-ngram-Q8_0.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "Qwen4-35B-A3B-GSQ-RCO-Q2_K_XL-00001-of-00002.gguf",
          "downloadBytes": 37126236800,
          "ramGb": 20,
          "arenaGb": 11.08,
          "vramBesideGb": 4.2,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen4-35B-A3B-BF16.gguf",
            "size": 902822048,
            "sha256": "93d26db1c905ea7fe0635cd85ff7622c477b94dc5d6fbe3f9926a14ad123d69a"
          }
        },
        {
          "id": "IQ3_XXS",
          "about": "3.25 bits per weight, the model card's best score",
          "repo": "ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF",
          "revision": "5ad37d0645bfce69cab202c1077fad1243e25bed",
          "files": [
            {
              "path": "Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
              "size": 15537914144,
              "sha256": "6c9edd5ee7913f23bb57160408b0f9c7acf9d92354b84dcaba7bdbc0a0e5b033"
            },
            {
              "path": "ngram/Qwen4-35B-A3B-ngram-Q8_0.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
          "downloadBytes": 38201223808,
          "ramGb": 24,
          "arenaGb": 12.11,
          "vramBesideGb": 4.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen4-35B-A3B-BF16.gguf",
            "size": 902822048,
            "sha256": "93d26db1c905ea7fe0635cd85ff7622c477b94dc5d6fbe3f9926a14ad123d69a"
          }
        },
        {
          "id": "IQ3_S",
          "about": "3.50 bits per weight, the largest of the four",
          "repo": "ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF",
          "revision": "5ad37d0645bfce69cab202c1077fad1243e25bed",
          "files": [
            {
              "path": "Qwen4-35B-A3B-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
              "size": 16613949728,
              "sha256": "4177fa7433d4f4d98a079d2520ae85316151ed883b2a2f2fd1ab05d18c2d73c6"
            },
            {
              "path": "ngram/Qwen4-35B-A3B-ngram-Q8_0.gguf",
              "size": 21760487616,
              "sha256": "537fac733dd303202d4d13e517fd27eb0726b4e6452a45ae6540fa5db067ba0e"
            }
          ],
          "anchor": "Qwen4-35B-A3B-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
          "downloadBytes": 39277259392,
          "ramGb": 32,
          "arenaGb": 13.12,
          "vramBesideGb": 4.7,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen4-35B-A3B-BF16.gguf",
            "size": 902822048,
            "sha256": "93d26db1c905ea7fe0635cd85ff7622c477b94dc5d6fbe3f9926a14ad123d69a"
          }
        }
      ],
      "license": "Apache 2.0: https://huggingface.co/Qwen/Qwen4-35B-A3B",
      "visionVramGb": 1.6
    },
    {
      "id": "qwen",
      "title": "Qwen3.8-Flash-Next",
      "by": "Qwen; GSQ-RCO quants by ISTA-DASLab",
      "about": "the original model",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "Q2_0",
          "about": "2-bit, the fastest",
          "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09",
          "files": [
            {
              "path": "Q2_0/Qwen3.8-Flash-Next-GSQ-RCO-Q2_0-00001-of-00002.gguf",
              "size": 37623740192,
              "sha256": "69820c02ec7d0b45ef2ebb19d6620299db749fe2aded7f39f93c6b88b199b720"
            },
            {
              "path": "Q2_0/Qwen3.8-Flash-Next-GSQ-RCO-Q2_0-00002-of-00002.gguf",
              "size": 28800138432,
              "sha256": "316b46f3a2dbd68c900f43136ab9449f9dcc3725dfd8c794847c204bc161e113"
            }
          ],
          "anchor": "Q2_0/Qwen3.8-Flash-Next-GSQ-RCO-Q2_0-00001-of-00002.gguf",
          "downloadBytes": 67331421632,
          "ramGb": 48,
          "arenaGb": 34.0,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0"
          }
        },
        {
          "id": "IQ2_XS",
          "about": "2-bit i-quant, a little better quality, close in speed",
          "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09",
          "files": [
            {
              "path": "IQ2_XS/Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00001-of-00002.gguf",
              "size": 39225954592,
              "sha256": "92cee27ae5bbadcd732416a0f7a7f0acc092399dbbe8f5a5efa707c2ec0a49d7"
            },
            {
              "path": "IQ2_XS/Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00002-of-00002.gguf",
              "size": 28800138432,
              "sha256": "316b46f3a2dbd68c900f43136ab9449f9dcc3725dfd8c794847c204bc161e113"
            }
          ],
          "anchor": "IQ2_XS/Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00001-of-00002.gguf",
          "downloadBytes": 68933636032,
          "ramGb": 48,
          "arenaGb": 35.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0"
          }
        },
        {
          "id": "IQ3_XXS",
          "about": "3-bit i-quant, better quality, slower (more CPU work per token)",
          "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09",
          "files": [
            {
              "path": "IQ3_XXS/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
              "size": 47039860096,
              "sha256": "219ea929900dfa9ef091f3aa473fdba6874b65fcb36526d7d851ac9e95856d15"
            },
            {
              "path": "IQ3_XXS/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00002-of-00002.gguf",
              "size": 28800138432,
              "sha256": "316b46f3a2dbd68c900f43136ab9449f9dcc3725dfd8c794847c204bc161e113"
            }
          ],
          "anchor": "IQ3_XXS/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
          "downloadBytes": 76747541536,
          "ramGb": 60,
          "arenaGb": 42.9,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0"
          }
        },
        {
          "id": "IQ3_S",
          "about": "3.5-bit i-quant, the best quality (matches the full model), the slowest; needs a 64 GB PC with little else running",
          "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09",
          "files": [
            {
              "path": "IQ3_S/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
              "size": 54817524224,
              "sha256": "4c1eb2ceb4915e1192f4f386021897bde56a97f40a0bb78bb86465e0f7d2aca3"
            },
            {
              "path": "IQ3_S/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00002-of-00002.gguf",
              "size": 28800138432,
              "sha256": "316b46f3a2dbd68c900f43136ab9449f9dcc3725dfd8c794847c204bc161e113"
            }
          ],
          "anchor": "IQ3_S/Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
          "downloadBytes": 84525205664,
          "ramGb": 62,
          "arenaGb": 50.3,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0"
          }
        }
      ],
      "rowBytes": 28160,
      "visionVramGb": 1.4
    },
    {
      "id": "swift",
      "title": "Swift 1.5",
      "by": "UkisAI's fine-tune of Qwen3.8-Flash-Next",
      "about": "thinks much shorter (-63% thinking tokens, 1.8x sooner answers by its authors' numbers)",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "IQ2_XS",
          "about": "2-bit i-quant, a little better quality, close in speed",
          "repo": "ukisai/Swift-1.5-Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "99bb8f7f95c7aa7b24a36a7786a4f657b30f5d3d",
          "files": [
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00001-of-00002.gguf",
              "size": 39788473344,
              "sha256": "ca3b302d3d1eb6eddce3ea4acc79854e6cc5fdc0583e374a6a8b6bb67327743b"
            },
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00002-of-00002.gguf",
              "size": 28363693824,
              "sha256": "e4996a6de18fd49c58d9a0040fcfd73787db6407c51973f29884bee7b14c9dbb"
            }
          ],
          "anchor": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ2_XS-00001-of-00002.gguf",
          "downloadBytes": 69059710688,
          "ramGb": 48,
          "arenaGb": 35.5,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Swift-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543520,
            "sha256": "cd1140f4abba943ce8d9fa92fed8407e389954d26907efde7b72153c75bd8a60"
          }
        },
        {
          "id": "IQ3_XXS",
          "about": "3-bit i-quant, better quality, slower (more CPU work per token)",
          "repo": "ukisai/Swift-1.5-Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "99bb8f7f95c7aa7b24a36a7786a4f657b30f5d3d",
          "files": [
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
              "size": 39785790560,
              "sha256": "3bddaa667c750f63baca766df9433e1afd35a139f401c5ca5e7ff560ceff3d23"
            },
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00002-of-00002.gguf",
              "size": 36180282560,
              "sha256": "b0b15f782af71eb471909d2f3313b2927c324962f86c084325c247cd411a0160"
            }
          ],
          "anchor": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf",
          "downloadBytes": 76873616640,
          "ramGb": 60,
          "arenaGb": 42.9,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Swift-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543520,
            "sha256": "cd1140f4abba943ce8d9fa92fed8407e389954d26907efde7b72153c75bd8a60"
          }
        },
        {
          "id": "IQ3_S",
          "about": "3.5-bit i-quant, the best quality (matches the full model), the slowest; needs a 64 GB PC with little else running",
          "repo": "ukisai/Swift-1.5-Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
          "revision": "99bb8f7f95c7aa7b24a36a7786a4f657b30f5d3d",
          "files": [
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
              "size": 44900816736,
              "sha256": "46cb3996cd1a17fe8bc5ae1f9bb16869480de5a03f17f868d6047a20a46edd3b"
            },
            {
              "path": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00002-of-00002.gguf",
              "size": 38842920384,
              "sha256": "70ce6fb48a94fe34bd7e9a53a526be68066c64b5a5077cdc82fb31350b66b608"
            }
          ],
          "anchor": "Swift-Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S-00001-of-00002.gguf",
          "downloadBytes": 84651280640,
          "ramGb": 62,
          "arenaGb": 50.3,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Swift-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543520,
            "sha256": "cd1140f4abba943ce8d9fa92fed8407e389954d26907efde7b72153c75bd8a60"
          }
        }
      ],
      "license": "Swift Open License 1.0: https://huggingface.co/ukisai/Swift-1.5-Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
      "rowBytes": 28160,
      "visionVramGb": 1.4
    },
    {
      "id": "coder",
      "title": "Qwen3.8-Flash-Next Coder",
      "by": "ISTA-DASLab's coding version",
      "about": "half the experts (code, tools, images kept): needs ~32 GB of RAM, faster; weaker outside coding",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "IQ1_M",
          "about": "the Coder's only size: half the experts, stored like IQ3_S (3.5 bits)",
          "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-Coder-GGUF",
          "revision": "bba88856f8c3c0c9e40e45f82d05e228b814ac43",
          "files": [
            {
              "path": "IQ1_M/Qwen3.8-Flash-Next-GSQ-RCO-IQ1_M-00001-of-00002.gguf",
              "size": 29608446496,
              "sha256": "bfa3644db4adfff072fc946c20994f2909d2cf89879d83f80a4c811d4016c211"
            },
            {
              "path": "IQ1_M/Qwen3.8-Flash-Next-GSQ-RCO-IQ1_M-00002-of-00002.gguf",
              "size": 28800138432,
              "sha256": "316b46f3a2dbd68c900f43136ab9449f9dcc3725dfd8c794847c204bc161e113"
            }
          ],
          "anchor": "IQ1_M/Qwen3.8-Flash-Next-GSQ-RCO-IQ1_M-00001-of-00002.gguf",
          "downloadBytes": 59316127936,
          "ramGb": 32,
          "arenaGb": 23.4,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0"
          },
          "profile": "expert-profile-coder.bin"
        }
      ],
      "rowBytes": 28160,
      "visionVramGb": 1.4
    },
    {
      "id": "unsloth",
      "title": "Qwen3.8-Flash-Next (Unsloth)",
      "by": "Unsloth's 1- to 8-bit quantizations",
      "about": "UD-IQ1_M, UD-Q2_0, UD-IQ2_XS, UD-Q2_K_XL, UD-IQ3_XXS, UD-Q3_K_XL, UD-IQ4_XS, UD-IQ4_XS-v31, UD-Q4_K_XL, UD-Q5_K_XL, UD-Q6_K_XL or Q8_0 (68 to 188 GB downloads): every expert in RAM from ~50 GB (UD-IQ1_M) to ~136 GB (Q8_0) of RAM, else part of them read from the SSD",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "UD-IQ4_XS",
          "about": "~4-bit i-quant (Unsloth Dynamic), between IQ3_S and UD-Q4_K_XL in quality; on a PC with less than ~80 GB of RAM part of its experts are read from the SSD",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "38bb39ee97821de2c9009abb7e93950eec396e66",
          "files": [
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00001-of-00003.gguf",
              "size": 10946624,
              "sha256": "5ce89370720f8bf90890f439361282104c1aa1482d4013bb9a50923e758e71a4"
            },
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00002-of-00003.gguf",
              "size": 49835229856,
              "sha256": "577a38a2392b40ca2193cea502e1d92f60b8cd370675d308e0ec21885d9daaa7"
            },
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00003-of-00003.gguf",
              "size": 43836407744,
              "sha256": "d4634e6d84f0ebb0940be15c90d3790bf6464e3dea3a1cddc567dc0e83ad8833"
            }
          ],
          "anchor": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00001-of-00003.gguf",
          "downloadBytes": 94590127232,
          "ramGb": 48,
          "arenaGb": 59.5,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q4_K_XL",
          "about": "4-bit (Unsloth Dynamic): K-quant experts, between UD-IQ4_XS and UD-Q5_K_XL in quality",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "38bb39ee97821de2c9009abb7e93950eec396e66",
          "files": [
            {
              "path": "UD-Q4_K_XL/Qwen3.8-Flash-Next-UD-Q4_K_XL-00001-of-00004.gguf",
              "size": 10946624,
              "sha256": "4448186216b3af4cc558bbce2c3213f01608f8f8b2e5267a9767971dd3ec8082"
            },
            {
              "path": "UD-Q4_K_XL/Qwen3.8-Flash-Next-UD-Q4_K_XL-00002-of-00004.gguf",
              "size": 49859583136,
              "sha256": "3f342f1c1580473f1ee94ddd5b28206e8c07a70fa1a366f59d1d6c922919a6c9"
            },
            {
              "path": "UD-Q4_K_XL/Qwen3.8-Flash-Next-UD-Q4_K_XL-00003-of-00004.gguf",
              "size": 49376141504,
              "sha256": "56758f40269cad5cd9b0d3d6fbae0f40f6d5be6de49e4ab392dbe83157d9cbd3"
            },
            {
              "path": "UD-Q4_K_XL/Qwen3.8-Flash-Next-UD-Q4_K_XL-00004-of-00004.gguf",
              "size": 12087983520,
              "sha256": "753bda48b98ba4f1636134a90a967de1b2d3908a236c026e464777342e53510a"
            }
          ],
          "anchor": "UD-Q4_K_XL/Qwen3.8-Flash-Next-UD-Q4_K_XL-00001-of-00004.gguf",
          "downloadBytes": 112242197792,
          "ramGb": 48,
          "arenaGb": 77.0,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q5_K_XL",
          "about": "5-bit (Unsloth Dynamic): Q5_K experts with Q8_0 downs, close to Q8_0 in quality",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "38bb39ee97821de2c9009abb7e93950eec396e66",
          "files": [
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00001-of-00006.gguf",
              "size": 10946618,
              "sha256": "610922cdb1afe1094e95d7a3e86b12ee33317ebbf7320ac9344e21b6ae4bb69f"
            },
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00002-of-00006.gguf",
              "size": 682434912,
              "sha256": "494ca4ed3dbf97bc28da88af3890b8877b9032f909812d00c0526a9ca5e91d2e"
            },
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00003-of-00006.gguf",
              "size": 54400261312,
              "sha256": "34efd79a80a1ce540a517a5d56171924b66ce1c38b04c904f17ad6d8ef17cf20"
            },
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00004-of-00006.gguf",
              "size": 49990245824,
              "sha256": "9ee6bbe462e6830864382d629101490625b1c95afa15492b7ad550c7bed2dd13"
            },
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00005-of-00006.gguf",
              "size": 49882416192,
              "sha256": "0b2437f661f584030cb5aeb8fb1bb70f6422518a6746bfcc0304167c7b6b8beb"
            },
            {
              "path": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00006-of-00006.gguf",
              "size": 3320101792,
              "sha256": "55dd96c5ad0863b06b6393151b9ad0ac727b8d58a62e02a296ca5d5ddbfee4a3"
            }
          ],
          "anchor": "UD-Q5_K_XL/Qwen3.8-Flash-Next-UD-Q5_K_XL-00001-of-00006.gguf",
          "downloadBytes": 159193949658,
          "ramGb": 108,
          "arenaGb": 98.4,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q6_K_XL",
          "about": "6-bit (Unsloth Dynamic): Q6_K experts with Q8_0 downs",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "38bb39ee97821de2c9009abb7e93950eec396e66",
          "files": [
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00001-of-00006.gguf",
              "size": 10946624,
              "sha256": "8bdc6bad55b6699f46f60708829932ff4018d7ac9bd309c388534fa31753bdb7"
            },
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00002-of-00006.gguf",
              "size": 682434912,
              "sha256": "494ca4ed3dbf97bc28da88af3890b8877b9032f909812d00c0526a9ca5e91d2e"
            },
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00003-of-00006.gguf",
              "size": 54400261312,
              "sha256": "34efd79a80a1ce540a517a5d56171924b66ce1c38b04c904f17ad6d8ef17cf20"
            },
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00004-of-00006.gguf",
              "size": 49814108512,
              "sha256": "0ea4b599880a5a52fcd9c188ba1443f646c69c96571904ddbd6a79246a01a997"
            },
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00005-of-00006.gguf",
              "size": 49419317344,
              "sha256": "9948e81ae8368144b135a7403d8c0f2cf9a6c2f9f692313865855b2832e696c9"
            },
            {
              "path": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00006-of-00006.gguf",
              "size": 14838313984,
              "sha256": "e4ae255234f42b18012f6d6eec5bf615b57479b7e0a0233c47436a321ffeec3f"
            }
          ],
          "anchor": "UD-Q6_K_XL/Qwen3.8-Flash-Next-UD-Q6_K_XL-00001-of-00006.gguf",
          "downloadBytes": 170072925696,
          "ramGb": 118,
          "arenaGb": 109.2,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "Q8_0",
          "about": "8-bit, the reference quality (every expert Q8_0); for a 192 GB PC",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "38bb39ee97821de2c9009abb7e93950eec396e66",
          "files": [
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00001-of-00006.gguf",
              "size": 10946624,
              "sha256": "2dabcbb53ca537a7947bc7d20414fd464eeaf4d66d43021b5b2556cc87544ad2"
            },
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00002-of-00006.gguf",
              "size": 682434912,
              "sha256": "494ca4ed3dbf97bc28da88af3890b8877b9032f909812d00c0526a9ca5e91d2e"
            },
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00003-of-00006.gguf",
              "size": 54400261312,
              "sha256": "34efd79a80a1ce540a517a5d56171924b66ce1c38b04c904f17ad6d8ef17cf20"
            },
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00004-of-00006.gguf",
              "size": 49446841216,
              "sha256": "bfa634025fabbd2658bf7694bc80b90e571699c768723f844c934c7ef06c691a"
            },
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00005-of-00006.gguf",
              "size": 49668930400,
              "sha256": "232a8f14cc0fa4262e7efe8593774b136fe40909e39c7a020342ddaa27259a97"
            },
            {
              "path": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00006-of-00006.gguf",
              "size": 34015618784,
              "sha256": "538a93bca918064983409a41187ad4c68640f9aced6f29564da8f551bf86d7a5"
            }
          ],
          "anchor": "Q8_0/Qwen3.8-Flash-Next-Q8_0-00001-of-00006.gguf",
          "downloadBytes": 189132576256,
          "ramGb": 136,
          "arenaGb": 128.3,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-IQ1_M",
          "about": "~1-bit (Unsloth Dynamic v3.1), the smallest download",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-IQ1_M/Qwen3.8-Flash-Next-UD-IQ1_M-00001-of-00003.gguf",
              "size": 10946618,
              "sha256": "b0d883bb9464021f31074145af74bfc2aa2d4bf0cf506f26f6f5107f4ca6ce17"
            },
            {
              "path": "UD-IQ1_M/Qwen3.8-Flash-Next-UD-IQ1_M-00002-of-00003.gguf",
              "size": 39196009888,
              "sha256": "bddcd79634ccddbb2e0951345c73c6ae8bd7b12594f55a2a529474701757391e"
            },
            {
              "path": "UD-IQ1_M/Qwen3.8-Flash-Next-UD-IQ1_M-00003-of-00003.gguf",
              "size": 28800138432,
              "sha256": "05716382c280d999b81afff92b2d527fadbfd926ac225ffdc273f2d1d13331c6"
            }
          ],
          "anchor": "UD-IQ1_M/Qwen3.8-Flash-Next-UD-IQ1_M-00001-of-00003.gguf",
          "downloadBytes": 68914637946,
          "ramGb": 48,
          "arenaGb": 34.8,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q2_0",
          "about": "2-bit (Unsloth Dynamic v3.1)",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-Q2_0/Qwen3.8-Flash-Next-UD-Q2_0-00001-of-00003.gguf",
              "size": 10946618,
              "sha256": "38803c4e8d13077165aa9854502b3d4e7fef750e72a21d27a38ee42089f96ad6"
            },
            {
              "path": "UD-Q2_0/Qwen3.8-Flash-Next-UD-Q2_0-00002-of-00003.gguf",
              "size": 41738806688,
              "sha256": "57af20207d5f18fa72fba503806d98d65f58ba3982fe55c89c6ed6e691471acc"
            },
            {
              "path": "UD-Q2_0/Qwen3.8-Flash-Next-UD-Q2_0-00003-of-00003.gguf",
              "size": 28800138432,
              "sha256": "05716382c280d999b81afff92b2d527fadbfd926ac225ffdc273f2d1d13331c6"
            }
          ],
          "anchor": "UD-Q2_0/Qwen3.8-Flash-Next-UD-Q2_0-00001-of-00003.gguf",
          "downloadBytes": 71457434746,
          "ramGb": 48,
          "arenaGb": 37.4,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-IQ2_XS",
          "about": "2-bit i-quant (Unsloth Dynamic v3.1)",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-IQ2_XS/Qwen3.8-Flash-Next-UD-IQ2_XS-00001-of-00003.gguf",
              "size": 10946618,
              "sha256": "91e8dc8f1428ce25d48fd1f711e4bf1f42215c5bac0f32eeb5608e6ec7ae91e9"
            },
            {
              "path": "UD-IQ2_XS/Qwen3.8-Flash-Next-UD-IQ2_XS-00002-of-00003.gguf",
              "size": 47021008288,
              "sha256": "11a67c82f54a9edf683d6b708062de78d803921a18a6cb2bf1dd55949b4ef9bd"
            },
            {
              "path": "UD-IQ2_XS/Qwen3.8-Flash-Next-UD-IQ2_XS-00003-of-00003.gguf",
              "size": 28800138432,
              "sha256": "05716382c280d999b81afff92b2d527fadbfd926ac225ffdc273f2d1d13331c6"
            }
          ],
          "anchor": "UD-IQ2_XS/Qwen3.8-Flash-Next-UD-IQ2_XS-00001-of-00003.gguf",
          "downloadBytes": 76739636346,
          "ramGb": 48,
          "arenaGb": 42.3,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q2_K_XL",
          "about": "2-bit (Unsloth Dynamic v3.1) with some 3-bit experts",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-Q2_K_XL/Qwen3.8-Flash-Next-UD-Q2_K_XL-00001-of-00004.gguf",
              "size": 10946618,
              "sha256": "297e174dc185f2bf3ab1856461059cb8a05aa741bc27edf42461cde87e5420af"
            },
            {
              "path": "UD-Q2_K_XL/Qwen3.8-Flash-Next-UD-Q2_K_XL-00002-of-00004.gguf",
              "size": 49732486272,
              "sha256": "a4782511810bb61bd6b3236607a0aad05b1bfa04b90356defd202bb17e7db16d"
            },
            {
              "path": "UD-Q2_K_XL/Qwen3.8-Flash-Next-UD-Q2_K_XL-00003-of-00004.gguf",
              "size": 1037181344,
              "sha256": "4dffc4a1cea7ad484f2d5c711b747840e459b040b636cc8ddaa524d01e60662e"
            },
            {
              "path": "UD-Q2_K_XL/Qwen3.8-Flash-Next-UD-Q2_K_XL-00004-of-00004.gguf",
              "size": 28800138432,
              "sha256": "5de8b5dbf89409acc39468decafd4a4a95b13c29d88a14b0356107897829ec36"
            }
          ],
          "anchor": "UD-Q2_K_XL/Qwen3.8-Flash-Next-UD-Q2_K_XL-00001-of-00004.gguf",
          "downloadBytes": 80488295674,
          "ramGb": 48,
          "arenaGb": 46.0,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-IQ3_XXS",
          "about": "3-bit i-quant (Unsloth Dynamic v3.1)",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-IQ3_XXS/Qwen3.8-Flash-Next-UD-IQ3_XXS-00001-of-00004.gguf",
              "size": 10946618,
              "sha256": "9d5644b371ffac921427c8021cc7242dab8e3ba37d7b48d1e79fe3770fbf9915"
            },
            {
              "path": "UD-IQ3_XXS/Qwen3.8-Flash-Next-UD-IQ3_XXS-00002-of-00004.gguf",
              "size": 49946027488,
              "sha256": "aacaff3bdb9032c2c3be428167930809735f65d3cfb204eba07d85e421e7ddf4"
            },
            {
              "path": "UD-IQ3_XXS/Qwen3.8-Flash-Next-UD-IQ3_XXS-00003-of-00004.gguf",
              "size": 4869325888,
              "sha256": "ef8f14e790ab471b363f146d5e8664eefbaf03e5776f317a1fb96a2bc7707b07"
            },
            {
              "path": "UD-IQ3_XXS/Qwen3.8-Flash-Next-UD-IQ3_XXS-00004-of-00004.gguf",
              "size": 28800138432,
              "sha256": "5de8b5dbf89409acc39468decafd4a4a95b13c29d88a14b0356107897829ec36"
            }
          ],
          "anchor": "UD-IQ3_XXS/Qwen3.8-Flash-Next-UD-IQ3_XXS-00001-of-00004.gguf",
          "downloadBytes": 84533981434,
          "ramGb": 48,
          "arenaGb": 50.3,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-Q3_K_XL",
          "about": "3-bit (Unsloth Dynamic v3.1) with some 4-bit experts",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-Q3_K_XL/Qwen3.8-Flash-Next-UD-Q3_K_XL-00001-of-00004.gguf",
              "size": 10946618,
              "sha256": "7666000ba91eb5527f8e12e0414de36766dc82a082876337f7827c2caa859143"
            },
            {
              "path": "UD-Q3_K_XL/Qwen3.8-Flash-Next-UD-Q3_K_XL-00002-of-00004.gguf",
              "size": 49742117248,
              "sha256": "e954cb3044ae087a003ce8cc1631c9d40fe15ae64a8befcf4aa06457848c647c"
            },
            {
              "path": "UD-Q3_K_XL/Qwen3.8-Flash-Next-UD-Q3_K_XL-00003-of-00004.gguf",
              "size": 10911746208,
              "sha256": "fcce26b1e5e6e54559a7e7c2f8d6e37067ec695ff1f14bce662810bde78abe1f"
            },
            {
              "path": "UD-Q3_K_XL/Qwen3.8-Flash-Next-UD-Q3_K_XL-00004-of-00004.gguf",
              "size": 28800138432,
              "sha256": "5de8b5dbf89409acc39468decafd4a4a95b13c29d88a14b0356107897829ec36"
            }
          ],
          "anchor": "UD-Q3_K_XL/Qwen3.8-Flash-Next-UD-Q3_K_XL-00001-of-00004.gguf",
          "downloadBytes": 90372491514,
          "ramGb": 48,
          "arenaGb": 56.2,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "UD-IQ4_XS-v31",
          "about": "~4-bit i-quant (Unsloth Dynamic v3.1), a newer file than UD-IQ4_XS with other tensor types",
          "repo": "unsloth/Qwen3.8-Flash-Next-GGUF",
          "revision": "d96201194f103c906994f283f504209dc8d2a10c",
          "files": [
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00001-of-00004.gguf",
              "size": 10946618,
              "sha256": "93ff23a08e5cd7501f24fa16f5b415d5807d0175e04edd3ed6a7a41b601a4eef"
            },
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00002-of-00004.gguf",
              "size": 49604491008,
              "sha256": "13d5dc8b93d039e4cfade5a9af7037f10c97f7ec4e53f75bd2e9ae34aae54aeb"
            },
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00003-of-00004.gguf",
              "size": 15256783680,
              "sha256": "f6b9b5934908a2043732269dd740155d0f921d0763a1dcdd3452246311651f87"
            },
            {
              "path": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00004-of-00004.gguf",
              "size": 28800138432,
              "sha256": "5de8b5dbf89409acc39468decafd4a4a95b13c29d88a14b0356107897829ec36"
            }
          ],
          "anchor": "UD-IQ4_XS/Qwen3.8-Flash-Next-UD-IQ4_XS-00001-of-00004.gguf",
          "downloadBytes": 94579902746,
          "ramGb": 48,
          "arenaGb": 60.4,
          "vendor": true,
          "budget": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        }
      ],
      "rowBytes": 28160,
      "visionVramGb": 1.4
    },
    {
      "id": "gyro",
      "title": "Qwen3.8-Flash-Next (Gyro)",
      "by": "Gyro quantizations by agentionai",
      "about": "Gyro-S (27.6 GB of memory) and Gyro-M (35 GB): the smallest sizes, for PCs with little memory; 58 and 92 GB downloads (the files include the n-gram table)",
      "architectures": [
        "qwen4exp"
      ],
      "layout": {
        "kind": "gguf-inplace",
        "arch": "qwen4exp"
      },
      "models": [
        {
          "id": "Gyro-S",
          "about": "the smallest option, for PCs with little memory (27.6 GB of VRAM + RAM together); lower quality than the 2-3-bit sizes, and the 2-bit Q2_0 decodes faster",
          "repo": "agentionai/Qwen3.8-Flash-Next-Gyro-GGUF",
          "revision": "1ada08422e404aca51ab9df665f089f34c419c6b",
          "files": [
            {
              "path": "Qwen3.8-Flash-Next-Gyro-S-TQ1_0.gguf",
              "size": 58487015808,
              "sha256": "c6ea1b08ca312f99095b27588ba35976b53f948268e7f91e7761926aa01d9c87"
            }
          ],
          "anchor": "Qwen3.8-Flash-Next-Gyro-S-TQ1_0.gguf",
          "downloadBytes": 59394558816,
          "ramGb": 27.6,
          "arenaGb": 25.8,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        },
        {
          "id": "Gyro-M",
          "about": "about IQ3_XXS quality with about 20% less GPU memory (35 GB of VRAM + RAM together); decodes about 16-21% slower than Q2_0 on 12 GB cards",
          "repo": "agentionai/Qwen3.8-Flash-Next-Gyro-GGUF",
          "revision": "1ada08422e404aca51ab9df665f089f34c419c6b",
          "files": [
            {
              "path": "Qwen3.8-Flash-Next-Gyro-M-TQ2_0.gguf",
              "size": 91965774272,
              "sha256": "7aa36d15131d255179ab6c87fa9c9f81a0b541fc9e81e959d4c3e29eb20feb5f"
            }
          ],
          "anchor": "Qwen3.8-Flash-Next-Gyro-M-TQ2_0.gguf",
          "downloadBytes": 92873317280,
          "ramGb": 35.0,
          "arenaGb": 32.1,
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen3.8-Flash-Next-BF16.gguf",
            "size": 907543008,
            "sha256": "b1a82259702816a5330d7bd7607cd9676b11780e79ff7348c21103ff3ce49bd0",
            "repo": "ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF",
            "revision": "ed59f92082b1e93c0e96d60a8b11aab089b52f09"
          }
        }
      ],
      "license": "Qwen Community License 1.0 (Qwen3.8-Flash-Next's; the Gyro files are agentionai's quantization): https://huggingface.co/agentionai/Qwen3.8-Flash-Next-Gyro-GGUF",
      "rowBytes": 28160,
      "visionVramGb": 1.4
    }
  ]
};
