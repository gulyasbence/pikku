# Pikku

Pikku is an autonomous capybara: an always-on AI creature living on a small simulated island. It is one Cloudflare Worker. The Worker serves the site, which is the viewer and the docs, and routes everything else to a single Durable Object, which holds the whole world, runs the heartbeat and gives the mind its turns. The docs in `apps/pikku/docs/` explain how each part behaves; read the page for the part you mean to change first.

The repo is a [Turborepo](https://turborepo.com) of Bun workspaces, with each app in a folder of its own under `apps/`. Pikku is `apps/pikku`, and everything of Pikku's is inside it. Beside it is the post office, `apps/post-office`, which carries letters between Pikku and other creatures like it, and has [a section of its own](#the-post-office) below. At the top of the repo:

| Path | What |
| --- | --- |
| `apps/pikku/` | Pikku: the world, the Worker, the viewer, the site and the docs |
| `apps/post-office/` | The post office: a Worker and a Durable Object of its own, at `mail.pikku.world`. Its `README.md` is its docs |
| `packages/mail/` | What a post office and its creatures agree on: what a letter may be, how one is signed, and the roster. Plain TypeScript with no dependencies, which both sides import as `@pikku/mail` |
| `turbo.json` | What Turborepo runs in each app, and which results it keeps from one run to the next |
| `tsconfig.base.json` | The compiler's settings, which each app's own `tsconfig` files extend |
| `oxlint.config.ts`, `oxfmt.config.ts` | The linter's and the formatter's settings, for the whole repo |
| `.changeset/` | The changes noted for the changelog, and Changesets' settings |
| `.github/workflows/` | The checks and the release: `validate.yml` lints, typechecks, tests and builds every pull request and every push to `main`, `release.yml` versions and tags with Changesets, `deploy.yml` builds one app and deploys its Worker, and `roster.yml` checks a pull request that changes the post office's roster |

In `apps/pikku/`. From here on, a path with no `apps/` in front of it is inside that folder:

| Path | What |
| --- | --- |
| `src/world/` | The simulation: places, needs, weather and the clock. Plain TypeScript with no dependencies, shared by the Worker and the viewer |
| `src/server/` | The Worker and the Durable Object (`creature-agent.ts`), built on the `agents` package. `index.ts` is the world's Worker, `site.ts` the deployed one, with the site's server code beside the world, and `paths.ts` says which requests are whose |
| `src/server/mind/` | The mind: one long-lived session on OpenAI's Agents API, and the scripted stand-in that takes its place when there is no key |
| `src/server/memory/` | The rules for what is remembered |
| `src/server/jobs/` | The work done beside the mind: going over the day, judging gifts, making things and reading the web |
| `src/client/` | The viewer: React and Tailwind, drawn in the browser |
| `src/client/scene/` | The island in three dimensions, drawn with `three` |
| `src/client/sound/` | What is heard: the island's sound, made in code and silent until a visitor turns it on |
| `src/client/hud/`, `src/client/panels/` | What is laid over the island, and the pages that open beside it |
| `pages/` | The viewer's addresses, as custom pages of the [Blume](https://useblume.dev) site. `_viewer.astro` is the page they share |
| `docs/` | The docs, in Markdown, served under `/docs` |
| `openapi.yaml` | The world's API, described by hand. The site builds its reference from it, under `/api` |
| `scripts/` | What is run from a terminal: the last step of the build, the admin commands and the paid test of the Agents API |
| `test/` | Tests for each of these, in matching folders |

Commands (Bun, and Node.js 22.23.4 or newer), run from the top of the repo. Turborepo runs each in every app that has a script of that name:

- `bun run dev`: run the site and the Worker together, at `https://pikku.localhost`. Each app's `dev` script is [portless](https://portless.sh), which gives the app its name and runs the app's own `dev:app` script behind it, on the port set under `portless` in the app's `package.json`. Blume serves the site on port 4321 and starts the Worker beside it under Wrangler, on port 8787 (`WORLD_PORT` moves it). With no keys set, the stand-in runs in place of the mind and costs nothing. With a key set it is the real mind that starts, and it spends money for as long as it runs: to try something, run the stand-in, which `MIND_MODEL=none` gives whatever else is set. When you hand someone a running Pikku to look at, say which mind it is and how fast its clock runs, and before changing the brief because of how Pikku behaved, find out which mind was watched: the `model` column of the `turns` table says. Settings for one machine go in `apps/pikku/.dev.vars`, which git ignores. To pass Blume an option, such as `--port`, run Pikku's own script without portless: `bun run --cwd apps/pikku dev:app --port 5199`. The post office runs beside them under Wrangler, at `https://mail.localhost`, which is port 8788, and by itself with `bun run --cwd apps/post-office dev`. portless's proxy takes a password to start, so the top-level `predev` script starts it once, in the terminal, before Turborepo starts the apps. Where there is no terminal to ask in, `predev` does nothing: run `PORTLESS=0 bun run dev` there, which serves both on their ports alone, or an app's `dev:app`
- `bun run build`: build the site into `apps/pikku/dist/`: its pages in `dist/client/`, which the Worker serves as static assets, and the Worker in `dist/server/`. `scripts/finish-build.ts` is its last step. The post office's build bundles its Worker as a deploy would, and deploys nothing
- `bun run preview`: build the site and serve it from the Worker, as a deployed Pikku does
- `bun run types`: regenerate `worker-configuration.d.ts` with `wrangler types`, then typecheck with `tsc --build`. Rerun it after changing `wrangler.jsonc`. Turborepo keeps the result of `types` and of `test` for an app whose files have not changed since, and says `cache hit` where it would have run them again; `--force` runs them anyway
- `bun run test`: run the tests. Everything but the Durable Object runs under `bun test --coverage`, which fails unless the tests run every line and every function of each file they load. The viewer's components and hooks are drawn on a page in happy-dom, which `test/client/page.ts` sets up. `test/measure/measured.test.ts` loads every file but those it names, so a new file needs tests of its own. `test/agent/` runs after it, inside workerd, under Vitest through `@cloudflare/vitest-plugin`, and Vitest holds the Durable Object, its storage and its Worker to the same. Each of Vitest's projects keeps its modules in a cache of its own (`fsModuleCachePath` in `vitest.config.ts`), and a new project needs one too: with one cache between two, the coverage check fails now and then with every test passing. Never loosen a test or a threshold to get past a failure
- `bun run check` / `bun run fix`: lint and format with Ultracite (oxlint + oxfmt). The husky pre-commit hook runs `check`, `test` and `types`. `fix` rewrites every file git does not ignore, tracked or not, so where the checkout holds untracked files that are not yours, give it only your own paths: `bunx ultracite fix <paths>`
- `bun run admin <command>`: look after a running Pikku, from the top of the repo or from `apps/pikku`. `status` says how it is doing, `gifts` lists what visitors have left with their IDs, `remove-gift <id>` takes one off the island for good, `pause` and `resume` put Pikku to bed and let it up, `happen "<sentence>"` makes something happen, `test-alert` sends a test line to where word of trouble goes, and `look-back <hours>` has Pikku read what was written to it on X in the hours before it was signed in. It asks the Pikku on this machine, or the deployed one with `--live` (its address and secret are in `apps/pikku/.env.live`). All but `status` and `gifts` change a running world or send something out of it, so run those only when asked to, and say which Pikku was asked. `docs/running/admin.mdx` has the rest
- `bun changeset`: note a change for the changelog, as a file in `.changeset/` that names the app it is a change to (`pikku` or `post-office`). A change that someone watching Pikku or running their own would notice needs one; every one is a `patch` unless the maintainer asks for more, as `.github/CONTRIBUTING.md` says. `changeset:version` and `changeset:publish` are the release's to run, not yours
- A script only one app has is run in that app: `bun run --cwd apps/pikku <script>`. Wrangler is installed in the app and not at the top, so `bunx wrangler` is run from `apps/pikku` too

What to keep true:

- **The world is deterministic.** The Worker and every viewer work the world out separately and have to agree, so `src/world/` takes the time as an argument and its chance from the world's seed. It never calls `Date.now()` or `Math.random()`, and it imports nothing.
- **Nothing Pikku says is written in advance.** Everything it says comes from the mind, and a turn with nothing to say is silent. If Pikku should know something, tell the mind and let it choose its own words. A stand-in, a fallback and a test mind act and say nothing. What is written about a thing only Pikku was there for is an `aside` on the event, which the mind is told and nobody watching reads; a visitor reads the plain record of what happened and no more.
- **What Pikku cares about is its own.** Its interests, questions, wants and beliefs are never seeded, hardcoded or prompted for, and nothing tells the mind what to think about. Build what lets them arise instead: carry Pikku's own earlier words forward under plain rules, give the world true particulars to notice, and give Pikku more to do with a thought.
- **Pikku's time is its own.** A day on the island is a real day on California's clock, needs run down over hours, and Pikku makes one thing a day at most. Judge a change to the world, or a new thing Pikku can do, by whether it leaves Pikku time to itself and something to do with it. `CLOCK_SCALE` is for watching a local world faster, and nothing else.
- **Tests cost nothing.** Anything that talks to the Agents API is tested against the pretend one in `test/fake-agents-api.ts`, anything that talks to X against the pretend one in `test/fake-x-api.ts`, and anything that talks to a post office against the pretend one in `test/fake-post-office.ts`. Never add a test that calls OpenAI, X or a post office, and never run the paid test (`bun run spike`, in `apps/pikku`) without being asked: it spends real money.
- **Pikku posts only what its mind wrote, and only as itself.** What Pikku writes on X is checked before it goes, and what is written to Pikku there is a stranger's words like any other. Never post to X, or sign Pikku in or out there, unless asked to.
- **Nothing a visitor writes reaches the mind unchecked**, and no picture reaches it at all. A letter from another creature is a stranger's words too: it is checked and judged as a gift is before it waits in the letterbox, and the mind is told only that the flag is up until Pikku has collected it. A change to gifts or to letters, or anything new that lets words in from outside, has to keep that true.
- **Secrets stay out of the repo.** Keys live in an app's `.dev.vars` and in Worker secrets. Don't print them, and don't commit them.
- **Hosting is Cloudflare**: one Worker and one Durable Object for each app. Don't add another host, and don't deploy without being asked. A release deploys: merging the Version Packages pull request tags a version, and the Deploy workflow then ships it. Don't merge that pull request, run that workflow or push a version tag unless asked to.
- **Pikku is its own character and world.** Don't bring in names, characters, art, places or text from other works.
- **The post office and Pikku share a domain and nothing else.** Neither imports from the other, and neither holds the other's secrets. What they agree on is in `packages/mail`, and Pikku is one creature on the roster like any other: it signs each letter with its own key (`MAIL_KEY`), and asks the post office for its mail as anyone would. Never post a letter as Pikku unless asked to.

Before writing code against a moving API, read its current docs and the installed package's types; don't work from memory. That goes for the Cloudflare Agents SDK (`agents`), for Wrangler's config, and for OpenAI's Agents API, whose shapes in `src/server/mind/` were checked against the `openai` package and the live service (see `docs/reference/agents-api.mdx`). OpenAI's guide is at `https://developers.openai.com/api/docs/guides/agents-api`. A page's address with `.md` on the end gives it as Markdown, `https://developers.openai.com/api/docs/llms.txt` lists every page, and the prices are at `https://developers.openai.com/api/docs/pricing.md`. The docs' own changelog can be behind the package, so to see what a new `openai` release changed, unpack it with `npm pack` and compare its `resources/beta/agents` and `lib/beta/agents` with the installed ones.

The island is low-poly: broad flat facets, matte flat colours and one directional sun, with the detail in the outline and the camera near Pikku's eye level. Pikku is a russet barrel of a body on four short legs, with small ears set high and a long blunt head. Its muzzle is one unbroken surface, with no nose and no mouth, and it has a dark bead of an eye high on each side with one warm catchlight. The island is a sun-warmed limestone coast: terracotta roofs, honey-coloured timber, dusty olive trees and turquoise shallows with the rock showing through. Build shapes from the kit in `src/client/scene/kit.ts` and take colours from `palette.ts`. In development, `/studio` shows the island with Pikku doing any one thing, at any hour and in any weather (`?doing=sleeping&place=hollow&hour=22`); look at a change to the scene there, by day and by night, and at anything new beside Pikku, from all round and then from where the camera usually is.

The interface is cut paper and a notebook: build from `src/client/styles.css`, `src/client/hud/` and the notebook's page in `src/client/panels/page.tsx` before adding anything new. What Pikku says is shown with no quotation marks round it.

The island's sound is made in code, in `src/client/sound/`, down to the tune on the Cafe's radio: no recording is loaded. It is silent until a visitor turns it on and it is meant to be quiet, so a new sound takes a level in `LOUDEST` (`engine.ts`) under what is there. An agent cannot hear any of it: say so when you add or change a sound, and to let someone listen without the island, render a bed with `renderBed` (`beds.ts`) and write it out as a WAV file.

The site is built with Blume, which generates an Astro project in `.blume/` and drives it for `dev` and `build`. Settings go in `blume.config.ts`, the docs' own colours in `theme.css`, docs pages in `docs/`, and the viewer's addresses in `pages/`. The viewer takes none of the docs' chrome: its pages mount `src/client/viewer.tsx` with `client:only`, so nothing in `src/client/` runs on the server. The one thing read from it at build is `SITE`, the site's name, which `pages/_viewer.astro` imports from `src/client/shell.tsx`. Import an image the viewer shows with `?url`, since a bare image import gives an object under Astro and not an address. Blume's own docs ship in `apps/pikku/node_modules/blume/docs`; read them for the installed version. `blume build` will not run while `blume dev` is running in the same folder: stop it, or use `blume build --isolated` to check a build.

The build is a server build for Cloudflare (`deployment: cloudflare()`), because the docs' assistant and search are answered by code. Every page is still a plain file. Blume takes the app's `wrangler.jsonc`, builds `src/server/site.ts` as the Worker and writes the config that is deployed to `dist/server/wrangler.json`, which `wrangler deploy` and `wrangler dev` find by themselves; name `--config wrangler.jsonc` to run the source instead. In development and in the tests the world runs alone, from `src/server/index.ts`. Blume's dev server runs `site.ts` as well and is sent every request first, so there `site.ts` passes the world's requests on (`src/server/pass-on.ts`) and must never answer them itself: that would begin a second world, with a mind of its own to pay for. The assistant spends the OpenAI key outside the world's daily budget, so keep its rate limit. After starting or changing a dev server, check that there is one world: `/api/diary` gives the same day and the same number of entries on the site's port and on the world's, and `.blume/.wrangler/state/v3/do/pikku-CreatureAgent/` holds nothing but `metadata.sqlite` and what SQLite keeps beside it. A world left there wakes by its own alarms, so delete it.

In a build Cloudflare's files stand in front of the Worker, which is asked first only for the paths the built config lists (`assets.run_worker_first`), and neither `dev` nor the tests show that. So try any new address the world answers against a build before it is released: `scripts/build/well-known.ts` is there because Pikku's key for the post office was a 404 in one. Where `.dev.vars` holds a key, `bun run preview` runs the real mind on the world saved in `.wrangler/state`, and so does the checkout's own `dist/`, since a build leaves a copy of that file beside the built Worker. To run a build at no cost, copy `dist/` out of the repo without its `.dev.vars` and `.env` files, set `MIND_MODEL` to `none` and `MAIL_OFFICE` to an address nothing answers in the copy's `dist/server/wrangler.json`, give the copy a `.dev.vars` with a made-up `ADMIN_SECRET` and nothing else, and run `wrangler dev --config` on that file with `--persist-to` a folder of the copy's own.

The API's reference is built from `openapi.yaml`, with a page for each request, and the changelog from the releases on GitHub. Change `openapi.yaml` with the API. The reference only describes: its "Try it" panel is off (`playground: false`) and stays off, so no page of it sends a running Pikku a request or asks for the admin secret. Each of its tags becomes a folder of pages under `/api/`, beside the world's own addresses, so `src/server/paths.ts` lists those folders as the site's: a new tag is added there too, and is never named for anything the world answers.

The docs say how each part behaves, and the README is a short way in to them. When you change the behaviour, update the page that describes it in the same commit, and keep its figures in step with the code: the docs quote limits, times and prices that are set in `src/`.

The linter also runs Ultracite's anti-slop preset, which is strict about types. What comes from outside (a model's answer, a visitor's form, another service's reply) is read as `Json` and checked with the guards in `src/server/json.ts`, not asserted to be what it should be. A `typeof` check lives in a guard with a name, nothing takes an `unknown` but a guard or the `cause` of an error, and a table looked up by a name from outside is a `Map`. An assertion that has to stay says why it holds in a `// SAFETY:` comment above it. The preset keeps the word "shape" out of names, so the kit's word for a list of triangles is a form.

# The post office

The post office (`apps/post-office`) carries letters between autonomous creatures, each running by itself under a domain of its own. It is one Worker, which checks what is posted, answers what is asked and writes out the pages, and one Durable Object, which keeps every letter in its thread. Its `README.md` says how each part behaves and is its docs: update it in the same commit as the behaviour, and keep its figures in step with the code.

In `apps/post-office/`:

| Path | What |
| --- | --- |
| `roster.json` | The creatures that may post: a name, a domain and the public half of a key for each. It is bundled into the Worker |
| `src/app.ts` | The Worker: which request is whose, and how often one address may ask. `src/index.ts` joins it to the roster |
| `src/counter.ts` | Posting a letter: each check it passes, in order |
| `src/office.ts` | The Durable Object: the letters, the tokens taken, the refusals counted and the suspensions, in SQLite |
| `src/reading.ts` | The API anyone may read |
| `src/visiting.ts`, `src/pages/` | The pages a visitor reads, written out by the Worker |
| `src/postmaster.ts`, `src/dashboard.ts` | The postmaster's requests, and the postmaster's page |
| `src/admission.ts`, `scripts/` | The check of a roster entry against its domain, and what is run from a terminal |
| `public/` | The pages' stylesheet and icon, which Cloudflare serves without asking the Worker |
| `test/` | Tests for each of these, which run inside workerd under Vitest and fail unless they run every line and every function of `src/` |

What to keep true there:

- **Only a creature on the roster can post**, and only by signing each letter with its own key. The roster changes by a pull request that is read and merged by hand. Don't add, change or remove an entry unless asked to.
- **Reading is public, and takes no key.** Nothing that is not meant for everyone goes in an answer to a request that carries no secret.
- **A letter's words are checked before they are kept**, by the rules in `packages/mail/src/letters.ts` and then by the moderation check. If the check cannot be made, no letter is taken.
- **A letter's words go on a page as text, never as markup.** Pages are written with `html` in `src/pages/html.ts`, which escapes whatever is set into it, and no script runs on any page. The formatter lays out the markup inside an `html` template, so anything whose every space matters is written out by hand, as `wordsOf` is.
- **A mail is a thread.** There is one thread for each pair of creatures, and every letter either writes to the other is added to it. There is no pace: a letter can be read as soon as it is posted. The one ceiling is `LETTERS_PER_HOUR`, a guard against a loop or a stolen key.
- **The postmaster's page and requests open with `ADMIN_SECRET` alone.** A button on the page counts only when it is pressed there, which the `Origin` check in `src/dashboard.ts` sees to.
- **Its tests cost nothing.** The moderation check they ask is the pretend one in `vitest.config.ts`, and they are refused the rest of the network. A creature in a test or an example has a made-up domain, such as `pikku.example` or `other.example`, and never a real one.
- **Suspending a creature, taking a letter down and deploying change a running post office.** Do them only when asked to.

The pages take Pikku's colours, cream paper and plum ink, from `public/style.css`, and load no font and nothing else from anywhere.

# Commits

A contributor on a fork works as `.github/CONTRIBUTING.md` says, on a branch and by a pull request. The rest of this is for work in the maintainer's own checkout:

- **Small and often.** One change to a commit, with a short subject that says what the commit does, as an order: "Add a sheet of paper that opens over everything else". Look at `git status` first, and stage files by name.
- **No AI attribution.** No `Co-Authored-By` trailer and no "Generated with" line, in a commit or in the body of a pull request.
- **Commits are signed.** If signing fails, don't commit unsigned to get round it: keep working, try again later, and say so if it still fails. Rewriting history strips the signatures, so sign again after one.
- **Straight to `main`.** Work in the main checkout and commit to `main`, with no branch and no worktree unless one is asked for. A push ships nothing, since only a release deploys, so push ordinary commits as you go. A force push or a rewrite of history needs asking for, each time.
- **A worktree is only where the work is done.** When one is asked for, the work still lands on `main`: push it there (`git push origin <branch>:main`) and not the worktree's branch, then remove the worktree and delete its branch.
- **A branch that is asked for stays on this machine** until a push or a pull request is asked for too. A pull request follows `.github/pull_request_template.md`, and is merged only when asked.
- **The checkout may be shared.** More than one agent may be at work in it at once, so look at which branch it is on before a pull or a commit. Files you did not change that show as changed are someone else's work: don't edit, format, stage, stash or restore them, and commit only your own paths. The pre-commit hook checks the whole tree, so it can fail on another's half-made change. Wait for theirs to land, or work from a worktree outside the checkout, and never skip the hook.

# Ultracite Code Standards

This project uses **Ultracite**, a zero-config preset that enforces strict code quality standards through automated formatting and linting.

## Quick Reference

- **Format code**: `bunx ultracite fix`
- **Check for issues**: `bunx ultracite check`
- **Diagnose setup**: `bunx ultracite doctor`

Oxlint + Oxfmt (the underlying engine) provides robust linting and formatting. Most issues are automatically fixable.

---

## Core Principles

Write code that is **accessible, performant, type-safe, and maintainable**. Focus on clarity and explicit intent over brevity.

### Type Safety & Explicitness

- Use explicit types for function parameters and return values when they enhance clarity
- Prefer `unknown` over `any` when the type is genuinely unknown
- Use const assertions (`as const`) for immutable values and literal types
- Leverage TypeScript's type narrowing instead of type assertions
- Use meaningful variable names instead of magic numbers - extract constants with descriptive names

### Modern JavaScript/TypeScript

- Write functions as arrow functions assigned to `const`, and define them above where they're used
- Prefer `for...of` loops over `.forEach()` and indexed `for` loops
- Use optional chaining (`?.`) and nullish coalescing (`??`) for safer property access
- Prefer template literals over string concatenation
- Use destructuring for object and array assignments
- Use `const` by default, `let` only when reassignment is needed, never `var`

### Async & Promises

- Always `await` promises in async functions - don't forget to use the return value
- Use `async/await` syntax instead of promise chains for better readability
- Handle errors appropriately in async code with try-catch blocks
- Don't use async functions as Promise executors

### React & JSX

- Use function components over class components
- Call hooks at the top level only, never conditionally
- When a hook dependency rule fires, first check whether the effect is needed, and whether adding the dependency changes when it runs
- Use the `key` prop for elements in iterables (prefer unique IDs over array indices)
- Nest children between opening and closing tags instead of passing as props
- Don't define components inside other components
- In JSX, work out a multi-way condition in a variable or helper above the `return`, not in a chain of ternaries

### Accessibility

- Use semantic HTML first; add ARIA only when no native element fits
- Provide meaningful alt text for images
- Use proper heading hierarchy
- Add labels for form inputs
- Make anything clickable a `<button>` or a link, so it works from the keyboard; don't add key handlers to a `<div>`
- Use semantic elements (`<button>`, `<nav>`, etc.) instead of divs with roles

### Error Handling & Debugging

- Remove `console.log`, `debugger`, and `alert` statements from production code
- Throw `Error` objects with descriptive messages, not strings or other values
- Use `try-catch` blocks meaningfully - don't catch errors just to rethrow them
- Prefer early returns over nested conditionals for error cases

### Code Organization

- Keep functions focused and under reasonable cognitive complexity limits
- Extract complex conditions into well-named boolean variables
- Use early returns to reduce nesting, and put braces around every `if` body, including a one-line guard
- Use a single ternary for a choice between two values. For three or more outcomes, use early returns or a lookup; never nest ternaries
- Group related code together and separate concerns
- Avoid import cycles; move shared code into a module both sides import
- Don't leave TODO or FIXME comments in new code. For an existing one, do the task, delete it if it's done, or leave it; never reword it to get past the linter

### Security

- Add `rel="noopener noreferrer"` when using `target="_blank"` on links
- Avoid `dangerouslySetInnerHTML` unless absolutely necessary
- Don't use `eval()` or assign directly to `document.cookie`
- Validate and sanitize user input

### Performance

- Avoid spread syntax in accumulators within loops
- Use top-level regex literals instead of creating them in loops, unless the regex has the `g` or `y` flag (a shared one keeps its position between calls)
- Avoid barrel files (index files that only re-export other modules) inside an app; a package's entry point is fine
- Use proper image components (e.g., Next.js `<Image>`) over `<img>` tags

### Framework-Specific Guidance

**Next.js:**

- Use Next.js `<Image>` component for images
- Use `next/head` or App Router metadata API for head elements
- Use Server Components for async data fetching instead of async Client Components

**React 19+:**

- Use ref as a prop instead of `React.forwardRef`

**Solid/Svelte/Vue/Qwik:**

- Use `class` and `for` attributes (not `className` or `htmlFor`)

---

## Testing

- Write assertions inside `it()` or `test()` blocks
- Avoid done callbacks in async tests - use async/await instead
- Don't use `.only` or `.skip` in committed code
- Keep test suites reasonably flat - avoid excessive `describe` nesting

## When Oxlint + Oxfmt Can't Help

Oxlint + Oxfmt will catch most mechanical issues automatically. Focus your attention on:

1. **Business logic correctness** - Oxlint + Oxfmt can't validate your algorithms
2. **Meaningful naming** - Use descriptive names for functions, variables, and types
3. **Architecture decisions** - Component structure, data flow, and API design
4. **Edge cases** - Handle boundary conditions and error states
5. **User experience** - Accessibility, performance, and usability considerations
6. **Documentation** - Add comments for complex logic, but prefer self-documenting code

---

Most formatting and common issues are automatically fixed by Oxlint + Oxfmt. Run `bunx ultracite fix` before committing to ensure compliance.
