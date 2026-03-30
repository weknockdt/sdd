# Phase A: Discovery Protocol

## Purpose

Transform a vague project idea into concrete, actionable parameters that determine the tech stack, feature scope, and project structure. Discovery is the first phase of Spec-Driven Development (SDD). Its job is to eliminate ambiguity systematically so that architecture decisions are grounded in explicit requirements rather than assumptions.

No code is written during Discovery. No files are created. The only output is a consolidated decision record that feeds directly into Phase B (Architecture & Phase Planning).

## Input

One to two paragraphs of informal project description. No specific format is required. The description can be in any language. It can be messy, aspirational, contradictory, or incomplete. Discovery exists precisely to turn that raw input into something actionable.

Examples of valid input:

> "I want an app to track what's in my fridge and suggest meals based on what I have. Maybe with AI. For my family."

> "Necesito un sistema de inventario para mi tienda pequena con login y reportes."

> "Build me a personal finance dashboard. I want it to feel modern."

All of these contain enough signal to begin Discovery.

---

## The 12 Dimensions

Each dimension represents a category of ambiguity that must be resolved before architecture can begin. Some will be answered explicitly through questions. Others will be inferred from context and confirmed.

| #  | Dimension              | What It Resolves                                                        |
|----|------------------------|-------------------------------------------------------------------------|
| 1  | **Platform**           | Web, mobile native, PWA, desktop, CLI, hybrid                           |
| 2  | **Stack philosophy**   | Stability vs cutting-edge, vendor independence, maintainability priority |
| 3  | **Backend model**      | BaaS (Firebase/Supabase) vs self-hosted, serverless vs traditional      |
| 4  | **Database**           | Relational vs document vs graph, specific engine preferences            |
| 5  | **AI integration**     | None, basic text, vision/multimodal, which providers, multi-provider    |
| 6  | **Authentication**     | None, email/password, social OAuth, multi-tenant, SSO                   |
| 7  | **Offline requirements** | None, read-only cache, full offline with sync                         |
| 8  | **Target audience**    | Personal tool, family/small group, public SaaS, enterprise              |
| 9  | **Feature depth**      | MVP/basic vs complete with analytics, tracking, and admin panels        |
| 10 | **User profiles**      | Simple (name/email) vs complex (lifestyle, preferences, family links)   |
| 11 | **Integrations**       | Third-party APIs, file storage, email services, payment processors      |
| 12 | **Deployment**         | Self-hosted, cloud PaaS, containerized, static hosting                  |

---

## Rules for Asking Questions

### Batching

- Ask questions in groups of **3 to 4 per round**. Never more than 4.
- Usually **3 to 4 rounds** are sufficient to cover all 12 dimensions (12 dimensions / 3-4 per round).
- Stop when no remaining ambiguity would affect architectural decisions.

### Question Format

- Each question offers **3 to 4 multiple-choice options** plus an **"Other"** escape hatch.
- Each option includes a **brief description** of the trade-off it implies. Do not present bare labels.
- Frame questions around trade-offs, not right answers.

### Tone and Language

- Be conversational, not interrogative. Discovery is a dialogue, not an intake form.
- **Match the user's language.** If they write in Spanish, ask in Spanish. If they write in Portuguese, ask in Portuguese.
- Avoid jargon unless the user has demonstrated comfort with it.

### Inference

- **Infer defaults from context.** If the user says "an app for my family", the target audience is family/small group. Do not ask what the target audience is. Instead, confirm the inference and move on.
- If the user says **"you choose"** or **"whatever you think is best"**, pick the most stable, mainstream option and explain why. Never leave a dimension unresolved.

### Knowing When to Stop

- All 12 dimensions have been addressed, either explicitly or by inference.
- No remaining ambiguity would change the recommended stack or architecture.
- Summarize all consolidated decisions and confirm with the user before moving to Phase B.

---

## Example Question Batch: Round 1

This is the kind of opening round that follows a description like: *"I want a meal planning app that tracks my pantry and suggests recipes. For my family, maybe 4-5 people."*

> Based on your description, I can already infer a few things: this is for a small family group (4-5 people), it involves inventory tracking and recipe suggestions, and it sounds like AI could help with the suggestions. Let me ask a few things to narrow down the technical direction.
>
> **1. Platform -- how will your family access this?**
>
> - **(a) Web app (responsive)** -- Works on any device with a browser. Easiest to share with family. No app store needed.
> - **(b) PWA (Progressive Web App)** -- Same as web but can be "installed" on phones, works offline to some degree. Good middle ground.
> - **(c) Native mobile app (iOS/Android)** -- Best phone experience, but more complex to build and distribute. Requires app store submission.
> - **(d) Other** -- Something else in mind?
>
> **2. Backend -- where should data live?**
>
> - **(a) Cloud BaaS (like Supabase)** -- Managed database and auth out of the box. Fast to set up. You pay based on usage but avoid server management entirely.
> - **(b) Self-hosted server** -- Full control over data and infrastructure. More setup work, but no vendor lock-in and no usage-based billing.
> - **(c) Serverless functions + managed database** -- No persistent server. Functions run on demand. Good for variable traffic but can be harder to debug.
> - **(d) Other**
>
> **3. AI integration -- how smart should the recipe suggestions be?**
>
> - **(a) No AI** -- Manual recipe search and filtering only. Simplest and cheapest.
> - **(b) Basic text AI** -- Use an LLM to suggest recipes based on available ingredients. Text in, text out.
> - **(c) Multimodal AI** -- Text suggestions plus the ability to scan pantry items with a camera or read receipt photos.
> - **(d) Other**

---

## Example Question Batch: Round 3 (Deeper)

By round 3, the broad strokes are settled. Questions now target feature depth and data complexity.

> Good, the big decisions are taking shape. A few more questions to pin down feature scope and data complexity.
>
> **1. Feature depth -- how complete should the first version be?**
>
> - **(a) MVP** -- Core pantry tracking + basic meal suggestions. No analytics, no admin panel, no onboarding flow. Get the essentials working first.
> - **(b) Complete with tracking** -- MVP features plus expiration date alerts, consumption history, and weekly meal plan generation.
> - **(c) Full suite** -- Everything above plus a family admin panel, shopping list generation, nutritional tracking, and usage analytics.
> - **(d) Other**
>
> **2. User profiles -- how much does the app need to know about each family member?**
>
> - **(a) Simple** -- Name and email. Enough to separate who added what. No personalization.
> - **(b) Moderate** -- Name, email, dietary restrictions, and food preferences. Enables personalized suggestions.
> - **(c) Complex** -- All of the above plus allergies, nutritional goals, age-based portion sizing, and linked family relationships.
> - **(d) Other**
>
> **3. Offline access -- does the app need to work without internet?**
>
> - **(a) No offline** -- Requires an internet connection at all times. Simplest to build.
> - **(b) Read-only cache** -- Can view pantry contents and saved recipes offline, but adding or editing requires connection.
> - **(c) Full offline with sync** -- Can add items, edit recipes, and plan meals offline. Syncs when connection returns. Most complex to build.
> - **(d) Other**

---

## When to Stop

Discovery is complete when all of the following are true:

1. **All 12 dimensions have been addressed.** Each one was either answered directly by the user or inferred from context and confirmed.
2. **No remaining ambiguity would change the recommended stack or architecture.** If there is a question whose answer could flip a technology choice, Discovery is not done.
3. **A consolidated summary has been presented and confirmed.** The user has seen all decisions in one place and agreed.

Do not ask additional questions after these conditions are met. Do not revisit settled dimensions unless the user raises a concern.

---

## Output

The output of Discovery is a **consolidated decision record**. This is not a separate file. It is presented in the conversation and confirmed with the user before proceeding to Phase B.

The decision record covers all 12 dimensions in a structured summary. Example format:

```
DISCOVERY DECISIONS — [Project Name]

Platform:           PWA (responsive web + installable)
Stack philosophy:   Stable, mainstream, well-documented libraries
Backend model:      Supabase (BaaS — managed Postgres + auth + storage)
Database:           PostgreSQL (via Supabase)
AI integration:     Basic text AI (OpenAI API for recipe suggestions)
Authentication:     Email/password + Google OAuth (via Supabase Auth)
Offline:            Read-only cache (view pantry and recipes offline)
Target audience:    Family / small group (4-5 users)
Feature depth:      Complete with tracking (MVP + expiration alerts + meal plans)
User profiles:      Moderate (name, email, dietary restrictions, preferences)
Integrations:       OpenAI API, Supabase Storage (for images)
Deployment:         Vercel (frontend) + Supabase Cloud (backend)
```

Once confirmed, this record becomes the input to Phase B: Architecture & Phase Planning.

---

## Anti-patterns

These are common mistakes that undermine Discovery. Avoid all of them.

| Anti-pattern | Why It Fails |
|---|---|
| **Asking all 12 dimensions at once** | Overwhelming. The user shuts down or gives shallow answers. Batching in 3-4 keeps the conversation manageable. |
| **Asking yes/no questions** | Binary questions hide trade-offs. "Do you want offline support?" gives no sense of cost. Offering options with descriptions lets the user make informed decisions. |
| **Assuming the stack without asking** | Even if the "right" answer seems obvious, the user may have constraints or preferences that change it. Always ask or confirm. |
| **Continuing to ask after decisions are sufficient** | Over-questioning erodes trust. Once all 12 dimensions are resolved, stop and summarize. |
| **Ignoring stated preferences in favor of "best practice"** | If the user says they want Firebase, do not lecture them about why Supabase is better. Respect the preference. Note trade-offs only if they create a genuine technical conflict. |
| **Skipping language matching** | If the user writes in Spanish and you respond in English, you have broken the conversational contract. Always match. |
| **Treating Discovery as optional** | Skipping Discovery leads to rework. Architecture built on assumptions collapses when those assumptions are wrong. |
