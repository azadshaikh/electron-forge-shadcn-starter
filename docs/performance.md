# Performance and starter review

Reviewed December 16–17, 2026 on Windows x64 with Electron 45.7.0. The default project already has a useful development loop. The most valuable changes here were keeping Search responsive on its first use, loading less code on Overview and separating test packages from ordinary builds.

## What changed

| Packaged output, bytes | Before | After |
| --- | ---: | ---: |
| JavaScript requested on Overview | 581,502 | 544,728 |
| JavaScript across all renderer pages | 581,502 | 585,973 |
| Application archive (`app.asar`) | 831,156 | 838,491 |

Both builds used the same lockfile and stock branding. The figures are uncompressed file sizes. The first page requests **6.3% less JavaScript**. The extra chunks and UI add 4,471 bytes across all renderer scripts. The archive includes app assets and excludes the Electron runtime. These numbers measure bytes and make no prediction about launch time or RAM savings.

- [Overview](../src/renderer/overview.tsx) and [Search](../src/renderer/components/search-palette.tsx) are available on first render. [Settings](../src/renderer/settings.tsx) and [the other example pages](../src/renderer/screens.tsx) load on demand. An earlier experiment also deferred Search and lost keystrokes after Ctrl+K. The packaged test now types immediately after the shortcut.
- [Main](../src/main.ts) reads shared OS state once for a window update and adds each window's maximized state separately. Copying version information no longer checks login or protocol registration. Preferences still use a small synchronous [settings file](../src/main/storage.ts). Profile slow disks before expanding the amount or frequency of writes.
- [Development cleanup](development.md#development-caches) retains useful caches. One branded Windows runtime here occupied about 358 MiB. Old, marked, inactive copies expire after a week. The [test runner](../scripts/desktop-test.mjs) removes its temporary package after success or failure and keeps the standalone app's production fuses intact.

## Reproduce the checks

1. Stop any other Forge process in the checkout. Run `npm ci`, `npm run check`, `npm run test:dev` and `npm run test:desktop` in order. The last test reports time from the Playwright launch call to the visible Overview heading. On reload, it records the app scripts requested and sums the corresponding Vite output files.
2. Compare repeated runs on the same hardware, architecture and power mode. Record the first launch separately from warm launches. In an earlier benchmark, five launches here with fresh profiles on the same host after warm-up took **959–1,132 ms** with a **978 ms median**. That includes Playwright overhead. There is no before-and-after timing comparison.
3. Run `npm run profile:memory` and compare the same checkpoints between builds. Use `npm run preview` for a manual production check with a fresh profile.
4. Use **View → Toggle Developer Tools** during development for rendering traces. Recheck the packaged flow on target devices. Development reloads, debugger connections and OS caches can all affect measurements.

## Window lifecycle profile

On Windows x64 with Electron 45.7.0, the [profiling script](../scripts/profile-memory.mjs) completed **300 cycles in 229 seconds**. Each cycle created a second window, opened Search with the keyboard, dismissed it with Escape, navigated to Settings, waited for the theme control and closed the window. Playwright used a temporary package with its inspector fuse enabled. The harness kept windows hidden to avoid taking desktop focus.

| Checkpoint | Elapsed | Main private memory | Main JS heap used |
| --- | ---: | ---: | ---: |
| Baseline | 3 s | 40.9 MiB | 5.5 MiB |
| 75 cycles, highest sample | 54 s | 66.5 MiB | 8.3 MiB |
| 100 cycles | 75 s | 43.5 MiB | 5.8 MiB |
| 200 cycles | 145 s | 46.3 MiB | 6.7 MiB |
| 300 cycles | 209 s | 46.8 MiB | 6.9 MiB |
| After 20 s idle | 229 s | 45.5 MiB | 6.9 MiB |

All 14 samples showed **one window, one WebContents and one renderer**. The script checks those counts and records [process memory](https://www.electronjs.org/docs/latest/api/process#processgetprocessmemoryinfo) in `.local/memory-profile.json`. Private memory finished 4.6 MiB above baseline and stayed between 45.6 and 46.8 MiB at checkpoints from 125 through 300. The JS heap grew slightly over that interval. No additional renderers remained at the checkpoints.

These figures cover the main process. Sampling misses short peaks. Hidden windows exercise less painting and GPU work, and a four-minute run cannot exclude a slow leak. Before shipping a product, repeat with visible windows, real data and longer idle, sleep and resume periods. Track renderer and GPU memory separately.

## Visible windows

Run `npm run profile:memory -- 500 --visible` on a dedicated desktop. This mode brings windows forward. Each cycle creates a second window, searches for language, selects the result with Enter, switches between light and dark, waits for the first window to update, visits Appearance and General, then closes the second window. Results go to `.local/memory-visible.json`.

For a longer run, choose **Actions → Desktop checks → Run workflow** and enable **Memory**. The Windows runner sets `FORGE_SOAK_MINUTES=120` and runs `npm run profile:memory -- 2000 --visible`. The same main process handles 80 groups of 25 cycles. Between groups the test closes the last window to the tray when available, waits until the next scheduled checkpoint and activates the app again. It sends Electron suspend and resume events, checks the saved bounds and renderer response, and samples memory again. The final sample follows a minute of idle time. Download the **memory-visible** artifact for the measurements. The test checks window, web contents and renderer counts. Review the memory trend separately.

### Two-hour Windows run

The Windows x64 profile used Electron 45.7.0 during development of v1.0.0. Repeat the [visible-window test](#visible-windows) on your own build to compare against this baseline.

The profile completed 2,000 visible window cycles, 80 tray restores and 80 simulated suspend and resume cycles in two hours, then idled for 60 seconds. All 162 samples recorded one window, one WebContents and one renderer after the extra window closed. Peaks below are the highest sampled values. Shorter spikes between samples may be higher.

| MiB | Baseline | Highest sample | Cycle 2,000 | Final resume | After idle |
| --- | ---: | ---: | ---: | ---: | ---: |
| Main private | 41.7 | 62.8 | 50.9 | 49.9 | 49.4 |
| Main JavaScript heap used | 5.6 | 8.0 | 5.6 | 5.6 | 5.6 |
| Renderer working set | 101.7 | 177.0 | 79.8 | 66.3 | 57.9 |
| GPU process working set | 63.9 | 71.5 | 32.1 | 25.4 | 24.5 |

Main private memory finished 7.7 MiB above launch. The median after each burst of activity was 49.1, 50.2, 50.2 and 50.6 MiB across successive half hours. The last three medians were within 0.4 MiB of each other. The heap returned to its starting size and no extra renderers remained at the sample points. These measurements cover the starter workload on one Windows runner. Physical sleep, a full workday and product-specific data still need separate testing.

### Earlier 500-cycle comparison

The earlier Windows x64 run completed 500 cycles in 282 seconds followed by 60 seconds idle. All 22 samples recorded one window, one WebContents and one renderer.

| MiB | Baseline | Highest sample | Cycle 500 | After idle |
| --- | ---: | ---: | ---: | ---: |
| Main private | 41.8 | 64.9 | 54.5 | 53.3 |
| Main JavaScript heap used | 5.6 | 7.9 | 6.5 | 6.5 |
| Renderer working set | 97.6 | 183.0 | 125.9 | 78.6 |
| GPU process working set | 64.4 | 72.4 | 49.5 | 30.4 |

Main private memory ended 11.5 MiB above launch. At 200, 300, 400 and 500 cycles it measured 54.6, 53.9, 55.3 and 54.5 MiB. The measurements show no continuing rise over those checkpoints. Working sets include shared pages and vary with OS memory pressure. GPU process memory measures host RAM. This uses a real UI with the starter's sample data. It cannot establish behavior over an entire workday or with a product's data.

## How this compares

| Reference | Useful practice | In this kit |
| --- | --- | --- |
| [Electron React Boilerplate](https://github.com/electron-react-boilerplate/electron-react-boilerplate#readme) | Source reload, development smoke tests and a production preview command | Forge and Vite cover reload. Playwright exercises the dev bridge and the packaged UI. `npm run preview` launches the production package. |
| [Electron Vite React](https://github.com/electron-vite/electron-vite-react#readme) | Separate main and preload sources, debugger setup, Vitest and Playwright | Separate targets and both test layers are in place. A shared editor launch configuration would simplify debugging main and preload. |
| [Vite Electron Builder](https://github.com/cawa-93/vite-electron-builder#readme) | Platform builds, end-to-end checks and an update path | The CI matrix configures native makers and UI checks on all three hosts. Signing and update delivery require product-specific setup. |

## Performance guidance

[Electron's performance guide](https://www.electronjs.org/docs/latest/tutorial/performance) emphasizes measuring first, deferring expensive work, avoiding blocking I/O and bundling local assets. The starter already bundles its main and preload code, fonts, icons and examples, uses asynchronous renderer requests, and packages the app in ASAR.

Developers in the [Forge startup discussion](https://www.reddit.com/r/electronjs/comments/1s910i4/why_electronforge_builded_app_starts_so_slow/) suggest isolating startup stages and moving infrequent imports. The [Electron memory discussion](https://www.reddit.com/r/electronjs/comments/14fiu0p/) calls out production builds and measuring retained growth over time. A [packaged macOS slowdown](https://www.reddit.com/r/electronjs/comments/1j8slzq/) illustrates why testing the native architecture matters. These are individual experiences. Test changes against the actual workload.

**Before release**, repeat the desktop checks on the final tag and profile longer sessions with real product data. For products that add indexing, large files or heavy transforms, profile the main thread and move sustained CPU work to a worker. Preserve the sandbox, process isolation, GPU defaults and the user's browser profile.
