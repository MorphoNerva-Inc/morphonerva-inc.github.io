| page | metric | baseline v3.1 | fixed |
|---|---|---|---|
| / | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| / | warm fps / p95 ms | 57.4 / 18 | 57.4 / 18 |
| / | DPR2 4x fps / p95 ms | 57.3 / 18.2 | 57.4 / 18.2 |
| / | DPR2 6x fps / p95 ms | 57.4 / 18.2 | 57.4 / 18.1 |
| / | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| / | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.1 / 0 / 61.3 / 61.2 | 61.6 / 0 / 61.6 / 61.3 |
| / | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| / | theme x20 | ctx created 2->2, live 1->1, lost 0, heap KiB 8145->8155, GPU proc MiB 106.9->107.4 | ctx created 2->2, live 1->1, lost 0, heap KiB 8122->8132, GPU proc MiB 107->107.5 |
| / | resize x12 | live 1->1, heap KiB 8347->8147, GPU proc MiB 106.8->107.5 | live 1->1, heap KiB 8323->8123, GPU proc MiB 106.9->107.6 |
| / | interaction p98 ms @1x/4x/6x | 16 / 24 / 32 | 24 / 40 / 48 |
| / | trace 3 s @4x | 1911 tasks, 157.6 ms, max 2.3 ms, 5 GPU tasks, gz trace | 1860 tasks, 318.4 ms, max 41.2 ms, 5 GPU tasks, gz trace |
| /technology/ | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| /technology/ | warm fps / p95 ms | 57.3 / 18.1 | 57.3 / 18.1 |
| /technology/ | DPR2 4x fps / p95 ms | 57.1 / 18.3 | 57.3 / 18.2 |
| /technology/ | DPR2 6x fps / p95 ms | 57.2 / 18.3 | 57.3 / 18.2 |
| /technology/ | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| /technology/ | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.6 / 0 / 61.3 / 61.4 | 61.4 / 0 / 61.4 / 61.5 |
| /technology/ | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| /technology/ | theme x20 | ctx created 1->1, live 0->0, lost 0, heap KiB 4527->4542, GPU proc MiB 94->94.4 | ctx created 1->1, live 0->0, lost 0, heap KiB 4505->4520, GPU proc MiB 94.6->95.1 |
| /technology/ | resize x12 | live 0->0, heap KiB 5059->4528, GPU proc MiB 92.9->94.7 | live 0->0, heap KiB 5023->4506, GPU proc MiB 93.9->95.4 |
| /technology/ | interaction p98 ms @1x/4x/6x | 24 / 24 / 24 | 24 / 24 / 24 |
| /technology/ | trace 3 s @4x | 1680 tasks, 139.4 ms, max 3.5 ms, 5 GPU tasks | 1759 tasks, 153.6 ms, max 3.9 ms, 5 GPU tasks |
| /platform/ | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| /platform/ | warm fps / p95 ms | 57.3 / 18.1 | 57.4 / 18 |
| /platform/ | DPR2 4x fps / p95 ms | 57.3 / 18.2 | 57.3 / 18.1 |
| /platform/ | DPR2 6x fps / p95 ms | 57.4 / 18.2 | 57.2 / 18.2 |
| /platform/ | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| /platform/ | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.1 / 0 / 61.5 / 61.6 | 61.6 / 0 / 61.5 / 61.1 |
| /platform/ | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| /platform/ | theme x20 | ctx created 2->2, live 1->1, lost 0, heap KiB 8137->8147, GPU proc MiB 133.6->134.1 | ctx created 2->2, live 1->1, lost 0, heap KiB 8070->8080, GPU proc MiB 102.6->102.1 |
| /platform/ | resize x12 | live 1->1, heap KiB 8898->8138, GPU proc MiB 134.1->134.6 | live 1->1, heap KiB 8439->8071, GPU proc MiB 102.5->103 |
| /platform/ | interaction p98 ms @1x/4x/6x | 24 / 24 / 24 | 24 / 24 / 24 |
| /platform/ | trace 3 s @4x | 1706 tasks, 127.3 ms, max 3.3 ms, 5 GPU tasks | 1660 tasks, 212.5 ms, max 4.5 ms, 0 GPU tasks |
