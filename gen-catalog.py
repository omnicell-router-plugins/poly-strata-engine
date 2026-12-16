"""Refresh `src/catalog.ts` from a PolyStrata checkout's family tables.

Reads the vendor's own `terminal/setup.py` (repository, pinned revision, every
shard's byte count and sha256, the projector, the seed expert profile, the GGUF
architectures) and writes the static catalog the plugin ships. The numbers are
never typed by hand; a vendor catalog update is a regeneration.

  python plugins/poly-strata-engine/gen-catalog.py /path/to/PolyStrata-<tag>/terminal
  python plugins/poly-strata-engine/gen-catalog.py /path/to/.../terminal /path/to/catalog.ts
"""
from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from urllib.parse import urlparse


def load_setup(terminal: Path):
    sys.path.insert(0, str(terminal))
    spec = importlib.util.spec_from_file_location("poly_vendor_setup", terminal / "setup.py")
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def hf_parts(url: str) -> tuple[str, str, str]:
    """(owner/repo, revision, subdir) from an HF resolve URL."""
    parsed = urlparse(url)
    bits = parsed.path.split("/resolve/", 1)
    if len(bits) != 2:
        raise SystemExit(f"not an HF resolve URL: {url}")
    owner_repo = "/".join(bits[0].strip("/").split("/")[-2:])
    tail = bits[1].split("/", 1)
    revision = tail[0]
    subdir = tail[1].strip("/") if len(tail) > 1 else ""
    return owner_repo, revision, subdir


def flash_next_families(s) -> list[tuple[str, dict]]:
    """The QuantStack/Unsloth/Gyro families (architecture qwen4exp): ready-made
    engine packs and poly families have their own routes."""
    return [
        (fid, fam)
        for fid, fam in s.FAMILIES.items()
        if not fam.get("ready") and fam.get("hf") and fam.get("file") and fam.get("engine") is None
    ]


def flash_models(s, fid: str, fam: dict) -> list[dict]:
    """One Flash-Next family's models, resolved through the vendor's own URL
    builders (`model_hf`/`model_file`/`model_shards`) so a v3.1 revision or a
    per-model shard count is pinned the same way the vendor downloads it."""
    models = []
    mm_name = fam.get("mmproj")
    for mid, d in s.family_models(fid).items():
        quant = s.model_quant(mid)
        base_url = s.model_hf(fam, mid)
        repo, revision, subdir = hf_parts(base_url)
        shards = int(s.model_shards(fam, mid))
        names = [s.model_file(fam, mid, i) for i in range(1, shards + 1)]
        files = []
        for name in names:
            url = base_url + name
            pinned = s.file_pin(url)
            if not pinned:
                raise SystemExit(f"no pin for {url}")
            rel = name if "/" in name else "/".join(p for p in (subdir, name) if p)
            files.append({"path": rel, "size": pinned[0], "sha256": pinned[1]})
        mmproj = None
        if mm_name:
            mm_base = (fam.get("mmproj_hf") or fam.get("hf")).replace("{q}", quant)
            mm_repo, mm_rev, mm_sub = hf_parts(mm_base)
            mm_url = mm_base + mm_name
            pinned = s.file_pin(mm_url)
            if not pinned:
                raise SystemExit(f"no pin for {mm_url}")
            mm_rel = "/".join(p for p in (mm_sub, mm_name) if p)
            mmproj = {"path": mm_rel, "size": pinned[0], "sha256": pinned[1]}
            if mm_repo != repo or mm_rev != revision:
                mmproj["repo"] = mm_repo
                mmproj["revision"] = mm_rev
        total = sum(f["size"] for f in files) + (mmproj["size"] if mmproj else 0)
        entry = {
            "id": mid,
            "about": d.get("about") or fam.get("about") or "",
            "repo": repo,
            "revision": revision,
            "files": files,
            "anchor": files[0]["path"],
            "downloadBytes": total,
            "ramGb": d.get("ram_gb"),
            "arenaGb": d.get("arena_gb"),
            "vendor": True,
        }
        if d.get("budget"):
            entry["budget"] = True
        if mmproj:
            entry["mmproj"] = mmproj
        profile = d.get("profile") or fam.get("profile")
        if profile:
            entry["profile"] = profile
        models.append({k: v for k, v in entry.items() if v is not None})
    return models


def main(vendor: Path, out: Path) -> None:
    s = load_setup(vendor)
    version = getattr(s, "VERSION", "0.2.20-poly.14")
    default_arch = "qwen35moe"
    arch_overrides = {k: list(v) for k, v in s.POLY_GGUF_ARCHS.items()}

    groups = []
    for fid, fam in s.FAMILIES.items():
        if fam.get("engine") == "poly":
            groups.append((fid, fam, "poly"))
    for fid, fam in s.QWEN4_FAMILIES.items():
        groups.append((fid, fam, "qwen4"))
    for fid, fam in flash_next_families(s):
        groups.append((fid, fam, "flash"))

    families = []
    for fid, fam, kind in groups:
        if kind == "flash":
            # Flash-Next: the vendor's qwen4exp engine; setup_config writes no
            # arch for it, so the catalog supplies it (the server's model-card
            # and file-reader gates key on `arch == "qwen4exp"`).
            arches = ["qwen4exp"]
            models = flash_models(s, fid, fam)
            arch = "qwen4exp"
        else:
            is_qwen4 = kind == "qwen4"
            arches = ["qwen4exp"] if is_qwen4 else arch_overrides.get(fid, [default_arch])
            arch = fam.get("arch")
            models = []
            for mid, d in s.family_models(fid).items():
                base_url = (d.get("hf") or fam.get("hf")).replace("{q}", mid)
                repo, revision, subdir = hf_parts(base_url)
                template = (d.get("file") or fam.get("file")).replace("{q}", mid)
                shards = int(d.get("shards") or fam.get("shards") or 1)
                names = [template]
                if "{i}" in template:
                    names = [template.replace("{i}", str(i)) for i in range(1, shards + 1)]
                files = []
                # A family can publish its second shard under another name and
                # folder (the GSQ-RCO builds' ngram/ table). The vendor's own
                # shard_url/table_pin pair is the source of truth for both the
                # download path and the pin.
                shard2_file = fam.get("shard2_file")
                shard2_sub = hf_parts((fam.get("shard2_hf") or fam.get("hf")).replace("{q}", mid))[2]
                for name in names:
                    if shard2_file and name.endswith("-00002-of-00002.gguf"):
                        rel = shard2_file if "/" in shard2_file else "/".join(p for p in (shard2_sub, shard2_file) if p)
                        pinned = fam["sha256"].get(Path(shard2_file).name)
                    else:
                        rel = name if "/" in name else "/".join(p for p in (subdir, name) if p)
                        pinned = fam["sha256"].get(Path(name).name)
                    size, sha = pinned if pinned else (0, "")
                    files.append({"path": rel, "size": size, "sha256": sha})
                mmproj = None
                mm_name = fam.get("mmproj")
                if mm_name:
                    mm_url = (fam.get("mmproj_hf") or fam.get("hf")).replace("{q}", mid)
                    _, _, mm_sub = hf_parts(mm_url)
                    mm_rel = "/".join(p for p in (mm_sub, mm_name) if p)
                    mm_digest = fam["sha256"][mm_name]
                    mmproj = {"path": mm_rel, "size": mm_digest[0], "sha256": mm_digest[1]}
                total = sum(f["size"] for f in files) + (mmproj["size"] if mmproj else 0)
                entry = {
                    "id": mid,
                    "about": d.get("about") or fam.get("about") or "",
                    "repo": repo,
                    "revision": revision,
                    "files": files,
                    "anchor": files[0]["path"],
                    "downloadBytes": total,
                    "ramGb": d.get("ram_gb"),
                    "arenaGb": d.get("arena_gb"),
                    "vramBesideGb": d.get("vram_beside_gb"),
                    "vendor": True,
                }
                if mmproj:
                    entry["mmproj"] = mmproj
                profile = d.get("profile") or fam.get("profile")
                if profile:
                    entry["profile"] = profile
                models.append({k: v for k, v in entry.items() if v is not None})

        layout = {"kind": "gguf-inplace"}
        if arch:
            layout["arch"] = arch
        family = {
            "id": fid,
            "title": fam["title"],
            "by": fam.get("by") or "",
            "about": fam.get("about") or "",
            "architectures": arches,
            "layout": layout,
            "models": models,
        }
        if fam.get("tail_skip") is not None:
            family["tailSkip"] = fam["tail_skip"]
        if fam.get("tool_call_recovery"):
            family["toolCallRecovery"] = True
        if fam.get("license"):
            family["license"] = fam["license"]
        if fam.get("row_bytes") is not None:
            family["rowBytes"] = fam["row_bytes"]
        elif kind == "flash":
            # Flash-Next rows carry no row_bytes; the vendor's poly model uses
            # GLM_ROW_BYTES for them, so the catalog states that same number.
            family["rowBytes"] = int(getattr(s, "GLM_ROW_BYTES", 28160))
        if fam.get("vision_vram_gb") is not None:
            family["visionVramGb"] = fam["vision_vram_gb"]
        elif kind == "flash":
            # The vendor documents ~1.4 GB for the Flash-Next GPU image encoder
            # (setup.py comments) but lists no vision_vram_gb on these families.
            family["visionVramGb"] = 1.4
        families.append(family)

    catalog = {"version": f"PolyStrata {version}", "families": families}
    body = json.dumps(catalog, indent=2, ensure_ascii=False)
    text = (
        "/**\n"
        f" * The PolyStrata catalog, generated from the vendor's own family tables\n"
        f" * (`terminal/setup.py` at {version}): repository, pinned revision,\n"
        " * every shard's byte count and sha256, the projector, the seed expert\n"
        " * profile, and the GGUF architecture names the strata-poly engine reads.\n"
        " *\n"
        " * Generated data, not hand-edited: regenerate with `gen-catalog.py`.\n"
        " */\n"
        "import type { PolyCatalog } from './types.js';\n\n"
        f"export const POLY_CATALOG: PolyCatalog = {body};\n"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8")
    print(f"wrote {out} ({len(text)} bytes, {len(families)} families, {sum(len(f['models']) for f in families)} models)")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    out = Path(sys.argv[2]) if len(sys.argv) == 3 else Path(__file__).with_name("src") / "catalog.ts"
    main(Path(sys.argv[1]).resolve(), out.resolve())
