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
          "vendor": true
        }
      ]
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
          "vendor": true
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 639348160,
            "sha256": "3bff75ffeb2d6e0371ba7bd42e30d26a7d98aea681fa44b03b5a20891cfa2c5f"
          },
          "profile": "expert-profile-inkling-mini.txt"
        }
      ]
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
          "vendor": true
        }
      ]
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
          "vendor": true
        }
      ],
      "toolCallRecovery": true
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-GrootTeam_Groot-19B-A3B-261023-bf16.gguf",
            "size": 902822208,
            "sha256": "0140cef0473d63595a030c68b75b2c8d110bb623bb12ae5993c0cfdfb2d2b0a7"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 899283584,
            "sha256": "71f3cbc1f7cc0f30d09d41cfa924c0060827ebc33bf15ace7e86661e856f0160"
          }
        }
      ],
      "tailSkip": 6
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
          "vendor": true
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj.gguf",
            "size": 899283200,
            "sha256": "e277123529451fbcff6d880ad5bd7ada999f9d5e6339ba3639d06c5cef4763b1"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 1193058784,
            "sha256": "418a6d8723067cd712235facbbc5cba6c8fbbd413fc1292d2aace5a027d5a42f"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822016,
            "sha256": "d9ce31026d1cb1f3f8d5152e2e2a014d9d2b302b6c93a7dc07bb0a0487f52837"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-model-f16.gguf",
            "size": 1119575840,
            "sha256": "bff3b688e14c300eca273092c37c50a0ddfcc2054e079af1a0480edeed5d20f1"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-F16.gguf",
            "size": 908724544,
            "sha256": "39db176176a904b101f5173a4f03e785990f9279f94ab373c4fd629ae7011817"
          }
        }
      ]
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-BF16.gguf",
            "size": 902822144,
            "sha256": "db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e"
          },
          "profile": "expert-profile-qwen4.txt"
        }
      ],
      "license": "Apache 2.0: https://huggingface.co/Qwen/Qwen4-35B-A3B"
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
          "vendor": true,
          "mmproj": {
            "path": "mmproj-Qwen4-35B-A3B-BF16.gguf",
            "size": 902822048,
            "sha256": "93d26db1c905ea7fe0635cd85ff7622c477b94dc5d6fbe3f9926a14ad123d69a"
          }
        }
      ],
      "license": "Apache 2.0: https://huggingface.co/Qwen/Qwen4-35B-A3B"
    }
  ]
};
