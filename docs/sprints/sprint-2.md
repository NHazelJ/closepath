# Sprint 2

Dates: Dec 5 to Dec 14, 2026. Milestone: Sprint 2.

## Plan

Follow-up email (F3), the broker dashboard and lead routing (F4), showing requests (F5), Playwright end-to-end tests, polish, the blog post, and the 5 to 10 minute video. Issues 17 and 19 stayed out of scope. Stryker stayed cut. The app stays on free tiers.

## Retrospective

Shipped: lead routing and the broker dashboard (F4), Playwright end-to-end tests in CI, a production database with the demo accounts, and sign-in on https://closepath-liard.vercel.app. Follow-up emails (F3, issue 17) and the showing scheduler (F5, issue 19) were cut as out of scope and stay future work. Sign-in was failing because BETTER_AUTH_URL was missing, so Better Auth treated the live site as the wrong origin. Setting that variable and redeploying fixed it. The video was recorded on Dec 14.

What worked: demo accounts only, no new sign-ups on the live site, and keeping secrets out of chat and out of git.

Still open at the end of the sprint: the blog post, the README polish in PR 62, these sprint notes, the empty standup files, and each partner's 500-word reflection.

Next time: write the sprint note during the sprint, and set BETTER_AUTH_URL on the first production deploy.
