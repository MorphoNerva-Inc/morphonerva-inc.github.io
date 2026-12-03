## Concept imagery pipeline (FLUX.1-schnell, Apache-2.0)

Original, *illustrative* concept art for the Website v3.1 application cards (MORP-130, parent MORP-122). Nothing here depicts MorphoNerva hardware, fabs or measured data.

### Files

| File | Purpose |
|---|---|
| `prompts.json` | House style (cyanotype + ink editorial print) and one subject per card. The style wording avoids the usual generated-image tells: no glow, neon, holograms, circuit-board brains, signatures or lettering. |
| `workflow_flux_schnell_gguf_api.json` | ComfyUI API-format workflow (needs the ComfyUI-GGUF custom nodes): FLUX.1-schnell Q4_0 GGUF, euler, 4 steps, cfg 1.0, 1024×640. |
| `generate_local.py` | Same settings through stable-diffusion.cpp (MIT, Vulkan build) for AMD GPUs where ComfyUI is awkward. |
| `generate_space.py` | Same prompt/seed/size through the official `black-forest-labs/FLUX.1-schnell` Hugging Face Space (free ZeroGPU tier). |
| `generation_log.jsonl` | One row per generated image: prompt, seed, size, steps, backend, model licence, SHA-256, UTC time. `SOURCES.md` rows are copied from here. |
| `out/` | Raw outputs (git-ignored). Only selected, web-optimized files go to `public/assets/concept/`. |

### Model files (all free, no account needed)

| File | Source | Licence |
|---|---|---|
| `flux1-schnell-q4_0.gguf` | huggingface.co/leejet/FLUX.1-schnell-gguf | Apache-2.0 (FLUX.1-schnell) |
| `t5xxl-Q4_K_M.gguf` | huggingface.co/city96/t5-v1_1-xxl-encoder-gguf (`t5-v1_1-xxl-encoder-Q4_K_M.gguf`) | Apache-2.0 |
| `clip_l.safetensors` | huggingface.co/comfyanonymous/flux_text_encoders | MIT (OpenAI CLIP) |
| `ae.safetensors` | FLUX autoencoder, mirrored at huggingface.co/Comfy-Org/Lumina_Image_2.0_Repackaged (`split_files/vae/ae.safetensors`, 335,304,388 bytes) | Apache-2.0 |

### Backend notes (2026-12-02)

- The free Space works without an account but allows only about three anonymous runs per quota window; three trial images are logged from it.
- A laptop integrated GPU with 13 GB of shared RAM could not hold the Q4 model plus the T5 encoder alongside other workloads (stable-diffusion.cpp refused the allocation). Run `generate_local.py` on a workstation with a discrete GPU (4 GB VRAM is enough with `--offload-to-cpu`) and at least 16 GB of free RAM.
- Seeds replay exactly only on the same backend; ComfyUI, stable-diffusion.cpp and diffusers use different noise generators.

### Run

```bash
python generate_local.py <path-to-sd-cli> <models-dir> machines-infrastructure 1301 2207 3109
```

Pick one image per card, export to WebP (quality ~80, 1200 px wide) in `public/assets/concept/<card-id>.webp`, and copy its log row to `public/SOURCES.md`. Every caption must say *Illustrative concept art (FLUX.1-schnell); not MorphoNerva hardware*.
