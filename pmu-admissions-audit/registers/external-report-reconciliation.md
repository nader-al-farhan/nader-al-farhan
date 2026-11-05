# External report reconciliation — "PMU Admissions Office Page Audit" (third party)

Received 2026-11-05 (pasted into the session). Its author and date are not stated.

**Independence rule.** This audit does not adopt findings from earlier reports. The external report was used only as a list of URLs to re-check. Each of its claims was then tested live on 2026-11-05 with read-only GET requests: no forms, no log-in. Raw results: `../evidence/live-2026-11-05/url-status-45.txt`.

## 1. URL coverage (45 URLs)

| Result | Count | Note |
|---|---|---|
| HTTP 200 on `www.pmu.edu.sa` and on `pmu.edu.sa` | **45 / 45** | Legacy `.aspx` URLs 301-redirect (1–2 hops) to extension-less paths. The staff list redirects to `faculty.pmu.edu.sa/PMUStaffs/DepartmentStaffList/4`. |
| Already in this audit's crawl register or field notes | **45 / 45** | Graduate `application_form_*_gdp` pages = P34–P42. The Aptis PDF is the "Aptis Candidate Guide (Aug 2017)" legacy document (P08). |
| New URLs found by the external report | **0** | Our register has 72+ resources. The external report covers 44 pages plus 1 PDF. |

## 2. Claims tested

| External claim | Live test 2026-11-05 | Verdict |
|---|---|---|
| "Broken or inaccessible applicant-facing links" (top priority) | 45/45 URLs return 200. The only 403s seen came from PMU's CDN, and only for non-default User-Agent strings (see `../remediation/verification/LIVE-RUN-STATUS.md`). | **Not reproduced.** A tool sending a custom User-Agent sees "Access Denied", while a normal browser does not. This is a likely source of a false "broken link" finding. |
| "Outdated or conflicting admissions information" | Confirmed live. The G3 verifier finds 21 issues: 14 stale or defective strings, 1 contradiction, 6 value conflicts. The 2021/22 academic calendar (E44) is still served with 200. | **Confirmed** = F-01, F-03, F-04, F-05, F-08, F-12, F-22, F-23 and others (already registered). |
| "Visible encoding / Arabic-display problems" | All HTML is served as `charset=utf-8`. No mojibake byte patterns (`Ã`, `Ø`, `Ù`, `â€`, BOM) in any of the 44 HTML bodies. | **Not reproduced** in served HTML. The real Arabic issue is *absence*, not corruption: no Arabic rules pages (F-14) and no `lang`/`dir` attributes (F-29). |
| "PDF text extraction could not be completed" | Extracted in full here: 50 pages, 9,792 words. Created 2017-08-30 (CorelDRAW X6), modified 2019-03-12, title metadata "Untitled-1". Content is a generic British Council candidate guide ("© British Council 2017"), with no PMU-specific rules. | **Resolved.** It fits the existing legacy-document finding. The PDF title metadata "Untitled-1" is added as evidence. |
| "28 consolidated observations" | Not itemised in the text received, so they cannot be reconciled one by one. | **Cannot be verified.** If the full list is supplied, each item will be mapped to F-xx or logged as new. |

## 3. Additions to this audit from the cross-check
- F-16 evidence: an empty `<title>` on `/admission/registration_office` and on `/admission/admissions_queries`.
- G3 re-run 2026-11-05 on the live site: 21/21 fetched, 21 issues, unchanged since 2026-09-27.
- The verifier's User-Agent defect was fixed (the CDN rejected the custom agent).
