---
name: nomi-build
description: Use for each Nomi feature, fix and release. Complete and verify one build through production before starting the next.
---

# Nomi build cycle

1. Check the current branch, working tree, existing behaviour and agreed scope. Preserve unrelated changes. Define one coherent deliverable with observable acceptance criteria.
2. Implement the smallest complete end-to-end flow, including loading, empty and failure states, privacy and responsive layouts. Keep pending integrations visibly inactive. Never use fabricated production data.
3. Run the production build, typecheck, focused tests and relevant regressions. Exercise the actual interaction at mobile and desktop sizes. For access changes, test guest, owner, another user, admin and OAuth boundaries where applicable. Test migrations locally before applying them.
4. Fix failures at their source and rerun the affected checks. Do not advance on a failing check. Distinguish fixtures and simulated sessions from live evidence.
5. Within the user's deployment authorization, apply tested migrations, commit only intended files and deploy. Verify the commit on GitHub CI and the hosting platform. Exercise the live routes, access gates and primary interaction without touching real user records. If a live check fails, fix, retest and redeploy.
6. Report the evidence, limitations and release link. Only then begin the next build. Repeat until the requested scope is complete. Record concrete external dependencies and do not claim unverified functionality.
