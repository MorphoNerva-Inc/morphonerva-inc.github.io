"""Generate MorphoNerva concept art with FLUX.1-schnell (Apache-2.0).

Backend: the official black-forest-labs/FLUX.1-schnell Hugging Face Space
(free ZeroGPU tier, no paid spend). The same prompt, seed, size and step count
can be replayed in ComfyUI with workflow_flux_schnell.json, or in diffusers with
FluxPipeline; images will differ slightly between backends because the noise
generators differ, so the Space call is the reference for each logged seed.

Usage: python generate_space.py <card-id> <seed> [<seed> ...]
Writes raw PNGs to tools/comfyui/out/ (git-ignored) and appends one JSON line per
image to tools/comfyui/generation_log.jsonl.
"""
import datetime as dt
import hashlib
import json
import pathlib
import shutil
import sys

from gradio_client import Client

HERE = pathlib.Path(__file__).resolve().parent
SPACE = "black-forest-labs/FLUX.1-schnell"


def main() -> None:
    cfg = json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))
    card_id, seeds = sys.argv[1], [int(s) for s in sys.argv[2:]]
    card = next(c for c in cfg["cards"] if c["id"] == card_id)
    prompt = f"{card['subject']}, {card.get('style', cfg['style_suffix'])}"
    out_dir = HERE / "out"
    out_dir.mkdir(exist_ok=True)
    client = Client(SPACE, verbose=False)
    for seed in seeds:
        result, used_seed = client.predict(
            prompt=prompt, seed=seed, randomize_seed=False,
            width=cfg["width"], height=cfg["height"],
            num_inference_steps=cfg["steps"], api_name="/infer",
        )
        src = pathlib.Path(result if isinstance(result, str) else result["path"])
        dst = out_dir / f"{card_id}_s{int(used_seed)}{src.suffix}"
        shutil.copyfile(src, dst)
        row = {
            "card": card_id, "file": dst.name, "model": "FLUX.1-schnell",
            "model_licence": "Apache-2.0", "backend": f"hf-space:{SPACE}",
            "prompt": prompt, "seed": int(used_seed), "width": cfg["width"],
            "height": cfg["height"], "steps": cfg["steps"],
            "sha256": hashlib.sha256(dst.read_bytes()).hexdigest(),
            "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        }
        with (HERE / "generation_log.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")
        print(row["file"], row["sha256"][:12])


if __name__ == "__main__":
    main()
