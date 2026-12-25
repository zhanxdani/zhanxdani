<a href="https://tourricon.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg"><img src="assets/hero-light.svg" width="100%" alt="Zhantai Dan., founder and AI product engineer. I turn ideas into live products in weeks. AI agents write the code; I own the result."></picture></a>

I'm Zhantai, founder of **[Tourricon](https://tourricon.com/en)** and an AI product engineer. I turn ideas into live products in weeks: AI agents write the code, I own the product, the architecture and the result.

<sub>Prague · Bishkek &nbsp;·&nbsp; English, Russian, Czech</sub>

<p>
<a href="https://tourricon.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/btn-open-dark.svg"><img src="assets/btn-open-light.svg" height="46" alt="Open Tourricon"></picture></a>
<a href="https://tourricon.com/en/investors"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/btn-investors-dark.svg"><img src="assets/btn-investors-light.svg" height="46" alt="Investor page"></picture></a>
<a href="mailto:connect@tourricon.com"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/btn-contact-dark.svg"><img src="assets/btn-contact-light.svg" height="46" alt="Get in touch"></picture></a>
</p>

## What I'm building

<a href="https://tourricon.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-tourricon-dark.svg"><img src="assets/project-tourricon-light.svg" width="100%" alt="Tourricon, live marketplace: tours in Kyrgyzstan booked directly with local guides, with no agents in between."></picture></a>

<p>
<a href="https://fit-fresh.vercel.app"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-fitfresh-dark.svg"><img src="assets/project-fitfresh-light.svg" width="49%" alt="Fit-Fresh, live Telegram Mini App: workouts, progress tracking, a smoothie menu and a PRO plan for a fitness coach."></picture></a>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-jarvis-dark.svg"><img src="assets/project-jarvis-light.svg" width="49%" alt="Mobile Jarvis, live personal AI tool: ideas and tasks sent from Telegram land with a Claude agent on my Mac."></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-jpass-dark.svg"><img src="assets/project-jpass-light.svg" width="49%" alt="jpass, live agent security tool: AI agents sign in and store keys without ever seeing a password."></picture>
<a href="https://lefiria-landing.vercel.app"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-lefiria-dark.svg"><img src="assets/project-lefiria-light.svg" width="49%" alt="Lefiria, demo by invitation: a voice AI agent that produces a creator's blog, from topics and scripts to a teleprompter for filming."></picture></a>
</p>

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-kyrgyzreos-dark.svg"><img src="assets/project-kyrgyzreos-light.svg" width="100%" alt="KyrgyzREOS, construction control, in progress: one screen for the director of a building company that shows how many days late each house is and what a day of delay costs. The same Rust code runs on the server and in the browser."></picture>

<p>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-path-dark.svg"><img src="assets/project-path-light.svg" width="49%" alt="The Path, learning app, in progress: a free way to learn Islam step by step, in Russian. Works offline, has no ads, and no text goes public before an imam has approved it."></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/project-pult-dark.svg"><img src="assets/project-pult-light.svg" width="49%" alt="Pult, AI video studio, in progress: one person talks to the camera, the laptop does the editing, and nothing is published before it is approved on the phone."></picture>
</p>

## How I build

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/pipeline-dark.svg"><img src="assets/pipeline-light.svg" width="100%" alt="How I build: one founder, a team of AI agents. 1 Spec: I decide what to build and write it down. 2 AI agents: Claude Code writes most of the code. 3 Tests: 630+ end-to-end tests on a copy of the database. 4 Review: I read every change before it ships. 5 Deploy: every push goes live automatically."></picture>

<p>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/stat-weeks-dark.svg"><img src="assets/stat-weeks-light.svg" width="49%" alt="8 weeks from first commit to a live marketplace"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/stat-commits-dark.svg"><img src="assets/stat-commits-light.svg" width="49%" alt="1,470+ commits shipped to production"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/stat-tests-dark.svg"><img src="assets/stat-tests-light.svg" width="49%" alt="630+ end-to-end tests guarding every change"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/stat-ai-dark.svg"><img src="assets/stat-ai-light.svg" width="49%" alt="72% of commits written by AI agents"></picture>
</p>

<sub>Tourricon's codebase in December 2026. I'm glad to walk through the architecture and the code on a call.</sub>

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/pulse-dark.svg"><img src="assets/pulse-light.svg" width="100%" alt="Shipping pulse: my GitHub contributions per week over the last 26 weeks, redrawn every day."></picture>

<sub>Redrawn every morning by a <a href=".github/workflows/pulse.yml">GitHub Action</a> from my contribution calendar, private repositories included. Data: <a href="data/pulse.json">data/pulse.json</a>.</sub>

**Toolbox.** TypeScript · React · Postgres · Supabase · Cloudflare · Telegram Mini Apps · Playwright · Claude Code

<details>
<summary><b>Engineering stories</b></summary>
<br>

- **Moved production in one morning.** Tourricon started on a no-code AI builder. I rehearsed the move on a copy of the data, then switched production to infrastructure I control, in one morning.
- **A bug only iPhones could see.** The Telegram Mini App passed every Chromium test and still failed on iPhone: WebKit cancels a page navigation that starts while the app boots. Since the fix, every Mini App change is also checked in WebKit.
- **Keys the AI never sees.** I built jpass so agents can sign in and store API keys for me without a password ever appearing in the chat, the logs or the terminal.
- **One formula, two places.** In KyrgyzREOS the forecast for a building site is written in Rust. The same code runs on the server and, compiled to WebAssembly, in the browser, so the "what if" slider and the director's report come from one formula.
- **An approval that a typo takes away.** The Path keeps an imam's approval together with a fingerprint of the exact text. Change one word and the text is no longer approved: the public build leaves it out until the imam has read it again.

</details>

## My résumé is a diner

<a href="https://zhanxdani.vercel.app/3d"><picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/diner-still.webp"><img src="assets/diner.webp" width="100%" alt="A walk round Zhantonio's Pizza, the 3D diner that doubles as my résumé: the neon sign at dusk, the stand with its eight pizzas, the small worlds inside four of them, the robot cook and the delivery car at night"></picture></a>

A diner in 3D that runs in the browser: every pizza is a product, and a one-minute tour shows the rest. [Walk in](https://zhanxdani.vercel.app/3d), see it all [on one table](https://zhanxdani.vercel.app), or read the [plain CV](https://zhanxdani.vercel.app/cv) ([PDF](https://zhanxdani.vercel.app/cv.pdf)). [Сайт есть и на русском](https://zhanxdani.vercel.app/ru).

## Open to

Investment in Tourricon · Co-founding AI ventures · Building AI products for companies

Write to [connect@tourricon.com](mailto:connect@tourricon.com) or find me on X: [@zhantvi](https://x.com/zhantvi).

<details>
<summary><b>For investors: the brief</b></summary>
<br>

**The problem.** Travellers find tours in Kyrgyzstan through agents, random chats and Instagram: prices are opaque and reviews cannot be trusted. Local guides and small tour companies struggle to sell online and give up 20–30% to agents.

**What Tourricon does.** A catalog of moderated tours. A request goes straight to the organizer, to their dashboard and to Telegram, and the traveller pays the organizer directly, with no platform commission. Only a traveller with a completed trip can leave a review.

**What already works.** The catalog and moderation, requests with a Telegram bot, reviews and ratings, three languages (Russian, English, Kyrgyz), and dashboards for travellers, organizers, moderators and admins.

**How it makes money.** Listing is free today, while supply and demand gather in one place. The revenue it is built towards: paid tour promotion, tools for organizers, and partner services for travellers such as eSIM, tickets and insurance.

**The ask.** Tourricon is looking for an early-stage investor. The numbers, the team and the 12-month plan are best shared in person or on a call.

[Investor page](https://tourricon.com/en/investors) · [Request the deck](mailto:connect@tourricon.com?subject=Tourricon%3A%20investor%20deck%20request) · [На русском](https://tourricon.com/investors)

</details>

## Background

**Education.** Graduated from the Czech University of Life Sciences Prague and from the Kyrgyz-Russian Slavic University in Bishkek, where I studied organization management. Also studied information technology at Brno University of Technology.

**Before that.** Graphic designer and web developer at an IT company in Bishkek, then freelance web and digital projects.

<details>
<summary><b>Earlier work on GitHub</b></summary>
<br>

- **2026.** Data work in Python: [raindetector-2.0](https://github.com/zhanxdani/raindetector-2.0), a rain-event pipeline that keeps running on fallback data when its weather source is down. A [small blockchain in Rust](https://github.com/zhanxdani/simple-rust-blockchain).
- **2022.** Client websites in Bishkek: a [restaurant site with a cart, payments and search](https://github.com/zhanxdani/bahchai-backend-frontend), a [market site](https://github.com/zhanxdani/charlotteopt), an [agency site](https://github.com/zhanxdani/admiral), an [NFT marketplace front end](https://github.com/zhanxdani/nftforsky). iOS demos in Swift.

</details>

---

<sub>The cards on this page are drawn by <a href="scripts/build.py">scripts/build.py</a>; the typeface is Manrope, under the <a href="assets/OFL.txt">SIL Open Font License</a>.</sub>
