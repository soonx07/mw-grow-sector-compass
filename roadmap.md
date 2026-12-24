# Current work

- [ ] Update the live VPS — requires the owner to put their own database details in `.env.local` and `.dev.vars` (the tracked `.env` is the Lovable one and is overwritten on every update), run database update 2 on their own database, pull, build and restart.

- [x] Deposits by Bank / UPI / Crypto with scanner photos, UTR or hash and amount; $1 = ₹100 rate; withdrawal requests with a deduction charge; admin Settings menu.
- [x] Random Member IDs (like MW875623) for new members instead of a running series.
- [x] Make the member panel cards smaller on laptop and mobile.
- [x] Separate admin login at /admin opening the admin dashboard; admin access to all members, investments, business plan reports and full plan settings.
- [x] admin@admin.com has admin rights in the Lovable database (owner confirmed). On the owner's own database it must be registered and granted again once the VPS points there.
- [x] Top-ups go to Short-Term only; member Portfolio page listing every investment with amount, date and earnings; top-up amounts reported in member and admin panels.

- [x] Admin Members controls (each asks the action password): edit, block, add/remove funds, direct $20 activation, Leader switch, direct login in a new tab, password reset.
- [x] Leader modules (60-month cashback, leadership, tour & travel, awards) shown only to members switched on as Leader.
- [x] Admin site settings: Member ID prefix, registration on/off, block website, popup (homepage / dashboard, image up to 5 MB, note up to 100 words), one mobile one ID, one email one ID, colour theme, logo, meta description, admin email and password, news marquee on the dashboard; settings page arranged in sections.
- [ ] Owner's own database needs database update 3 (member controls and site settings) and update 4 (income closing and payouts).
- [x] Income Closing & Payout: closing settings per income type (IST), ROI and 15-level brokerage closings, member claims, admin release with deduction into the wallet, payout ledger with filters and CSV export in both panels, notifications, admin activity log.

## Business plan (membership platform)

- [x] Phase 1a: registration (name, email, mobile, password, sponsor ID), login, welcome letter, member dashboard, referral link, direct team.
- [x] Member panel with side menu: dashboard, membership, investments, top-up, brokerage preview, team, rewards progress, transactions, profile.
- [x] View Tree: expandable genealogy, member business details, pan/zoom and self/downline-only search.
- [x] $20 activation ($10 Short-Term + $10 Long-Term) and top-ups in multiples of $10: member pays outside the site and submits the reference, admin approves.
- [x] Admin page: overview, approve/reject payments, payment instructions. Admin rights are granted by hand to the owner's account (admin@admin.com once registered).
- [ ] Phase 1b: forgot password, profile editing, remaining public pages (How It Works, plans, FAQ, terms, risk disclosure).
- [x] Phase 3: monthly ROI and brokerage closings with admin release, payout ledger.
- [ ] Phase 4: cashback; admin approval and history for leadership, travel and awards — waits on how rupee business-volume targets compare with dollar investments and on award values.
- [ ] Phase 5: wallets, withdrawals, KYC, support, admin editing of rates and milestones, member management, reports and exports.
- [ ] Phase 6: security review, calculation tests, production preparation.
