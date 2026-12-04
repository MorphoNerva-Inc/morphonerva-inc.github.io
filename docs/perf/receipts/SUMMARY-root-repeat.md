| page | metric | baseline v3.1 | fixed |
|---|---|---|---|
| / | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| / | warm fps / p95 ms | 57.4 / 18 | 57.4 / 18 |
| / | DPR2 4x fps / p95 ms | 57.1 / 18.6 | 57.3 / 18.3 |
| / | DPR2 6x fps / p95 ms | 57.2 / 18.3 | 57.4 / 18.3 |
| / | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| / | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.7 / 0 / 61 / 61.3 | 61.3 / 0 / 61.4 / 61.8 |
| / | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| / | theme x20 | ctx created 2->2, live 1->1, lost 0, heap KiB 8122->8138, GPU proc MiB 145.6->146.1 | ctx created 2->2, live 1->1, lost 0, heap KiB 8148->8158, GPU proc MiB 106.1->105.8 |
| / | resize x12 | live 1->1, heap KiB 8323->8123, GPU proc MiB 105.7->146.3 | live 1->1, heap KiB 8346->8150, GPU proc MiB 104.9->106.1 |
| / | interaction p98 ms @1x/4x/6x | 24 / 24 / 40 | 24 / 24 / 40 |
| / | trace 3 s @4x | 1673 tasks, 183.1 ms, max 5.6 ms, 5 GPU tasks, gz trace | 1731 tasks, 141 ms, max 4.4 ms, 5 GPU tasks, gz trace |
