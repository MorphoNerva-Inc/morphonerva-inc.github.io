"""Generate MorphoNerva concept art locally with FLUX.1-schnell (Apache-2.0).

Backend: stable-diffusion.cpp (MIT) Vulkan build, running the Q4_0 GGUF
quantisation of FLUX.1-schnell on a small local GPU (weights offloaded to RAM). Same sampler settings
as workflow_flux_schnell_gguf_api.json (euler, 4 steps, cfg 1.0), so ComfyUI
with the ComfyUI-GGUF nodes replays the same prompt/seed/size; pixels differ
slightly between runtimes because their noise generators differ.

Usage: python generate_local.py <sd-exe> <models-dir> <card-id> <seed> [<seed> ...]
Writes raw PNGs to tools/comfyui/out/ (git-ignored) and appends one JSON line per
image to tools/comfyui/generation_log.jsonl.
"""
import datetime as dt
import hashlib
import json
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
MODELS = {
    "--diffusion-model": "flux1-schnell-q4_0.gguf",
    "--t5xxl": "t5xxl-Q4_K_M.gguf",
    "--clip_l": "clip_l.safetensors",
    "--vae": "ae.safetensors",
}


def main() -> None:
    sd_exe, models = sys.argv[1], pathlib.Path(sys.argv[2])
    card_id, seeds = sys.argv[3], [int(s) for s in sys.argv[4:]]
    cfg = json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))
    card = next(c for c in cfg["cards"] if c["id"] == card_id)
    prompt = f"{card['subject']}, {card.get('style', cfg['style_suffix'])}"
    out_dir = HERE / "out"
    out_dir.mkdir(exist_ok=True)
    for seed in seeds:
        dst = out_dir / f"{card_id}_local_s{seed}.png"
        cmd = [sd_exe, "--cfg-scale", "1.0", "--sampling-method", "euler",
               "--steps", str(cfg["steps"]), "-W", str(cfg["width"]), "-H", str(cfg["height"]),
               "--seed", str(seed), "--offload-to-cpu", "--vae-tiling",
               "-p", prompt, "-o", str(dst)]
        for flag, name in MODELS.items():
            cmd += [flag, str(models / name)]
        subprocess.run(cmd, check=True)
        row = {
            "card": card_id, "file": dst.name, "model": "FLUX.1-schnell (Q4_0 GGUF)",
            "model_licence": "Apache-2.0", "backend": "stable-diffusion.cpp master-1173-95bb623 (Vulkan, local)",
            "prompt": prompt, "seed": seed, "width": cfg["width"], "height": cfg["height"],
            "steps": cfg["steps"], "sampler": "euler", "cfg_scale": 1.0, "model_files": MODELS,
            "sha256": hashlib.sha256(dst.read_bytes()).hexdigest(),
            "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        }
        with (HERE / "generation_log.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")
        print(row["file"], row["sha256"][:12], flush=True)


if __name__ == "__main__":
    main()
