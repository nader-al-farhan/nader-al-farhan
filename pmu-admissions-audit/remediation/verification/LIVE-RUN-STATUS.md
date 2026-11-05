# Live run status — 2026-11-05

**Result: G3 NOT MET — 21/21 surfaces fetched, 0 unreachable, 21 issues** (`report-live-2026-11-05.md`). The 21 issues are the same as in the 2026-09-27 baseline and live run: no published defect was corrected in the 39 days between them.

## What changed in access (fact)
- The environment's network policy now lets this session reach `pmu.edu.sa`, `www.pmu.edu.sa` and `admissions.pmu.edu.sa` (HTTP 200).
- **New blocker, found and fixed:** PMU's CDN (Akamai, `errors.edgesuite.net`) answers `403 Access Denied` to *custom* User-Agent strings. Tested 2026-11-05:

| User-Agent | Result |
|---|---|
| `Python-urllib/3.11` (library default) | 200 |
| `curl/8.5.0` (curl default) | 200 |
| `PMU-Admissions-G3-Verifier/1.0` (old verifier value) | 403 |
| `PMU-G3/1.0` | 403 |
| `Mozilla/5.0 (compatible; PMU-G3-Verifier/1.0)` | 403 |

- Fix in `drift_check.py`: it now sends the library's own User-Agent by default (no impersonation). It adds `--user-agent` and raises a distinct `CDNBlocked` error, so a CDN refusal is never reported as a missing page. Two regression tests were added (7/7 pass).
- The portal (client-rendered) was captured with headless Chromium. Its text is in `rendered_2026-11-05/portal.txt`, and a full-page screenshot is in `../../evidence/live-2026-11-05/portal-full-1366.png`. It still reads "No events are currently published", with footer "2022 ©" (F-08).

## Rerun
```
python3 drift_check.py --rendered rendered_<date> --out report-live-<date>
```
