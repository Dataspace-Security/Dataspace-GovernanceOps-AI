# Case Studies — Proposal (for review, no code yet)

> For the **paid** Practitioner course. Review the format and the industry list,
> tell me what to add/remove/change, and I'll then build it.

## What a "case study" is here (vs. the other content types)
The course already has **lessons** (reference), **quizzes** (MCQ), **scenarios**
(one situation → pick a choice → verdict), and **assignments** (open task + model
approach). A **case study** is the most realistic: a **longer, industry-specific
story** of an organisation facing DPDP decisions, followed by analysis and
takeaways — "how the Act plays out in *this* sector."

### Proposed structure of each case study
- **Industry** badge + **Title**
- **The organisation** — short, realistic (fictional) company profile
- **What happened** — the situation / decision / incident (2–4 short paragraphs)
- **DPDP issues in play** — mapped to specific sections (e.g. s.6 consent, s.8(6) breach, s.16 transfer)
- **Analysis** — what the Act requires, where they went right/wrong, what good practice looks like
- **Discussion questions** — 3–4 reflective prompts (for self-study or team discussion)
- **Key takeaways** — a tight bullet list

### How it would appear in the app
- New `CaseStudy` content type attached to a course (Super-Admin editable later).
- A **`/case-studies`** index (industry-tagged cards) + **`/case-studies/[id]`** detail.
- Access gated to people **entitled to the course** (paid), same as scenarios/quizzes.
- Surfaced in the navbar/dashboard alongside Assignments.

---

## Proposed case studies (7, one per major DPDP-affected industry)

1. **Healthcare — "The clinic-chain breach & the research consent"**
   A hospital group suffers a patient-record exposure and separately wants to reuse
   patient data for research. *Sections:* 8(5)/(6) security & breach notice, 6
   consent (purpose limitation), 9 (paediatric records), 16 (cloud transfer).

2. **Banking / Fintech — "The lending app that over-collected"**
   A loan app demands contacts, SMS and location, processes on a US cloud, and faces
   an RBI-localisation tension. *Sections:* 4/6 grounds & no-bundling consent, 7
   legitimate uses, 16 transfers + sectoral law, 8 retention.

3. **E-commerce / Retail — "Marketing, ad-partners & the erasure wave"**
   A retailer markets without separate consent, shares data with ad partners, then
   gets a flood of access/erasure requests. *Sections:* 5 notice, 6 (marketing
   consent), 11/12 rights, 8(2) processors.

4. **EdTech — "Verifiable consent for a school platform"**
   A K-12 learning app must onboard under-18s, runs engagement analytics, and wants
   targeted ads. *Sections:* 9 children (verifiable parental consent + prohibitions),
   5/6 notice & consent, data minimisation.

5. **IT / SaaS & BPO — "Who's the Fiduciary? The processor's breach"**
   An Indian BPO processes a foreign client's customer data; a sub-processor leaks it.
   *Sections:* 2 (Fiduciary vs Processor), 8(2) contracts, 16 transfers, 17 (foreign-
   contract exemption).

6. **Social media / Consumer platform — "Becoming a Significant Data Fiduciary"**
   A large platform is notified as an **SDF**; must stand up DPO/audit/DPIA and rethink
   profiling. *Sections:* 10 SDF duties, 9 children, profiling & consent, electoral-risk factor.

7. **HR / Employer — "Employee monitoring & ex-staff data"**
   An employer runs device monitoring, background checks, and keeps ex-employee data
   for years. *Sections:* 7(i) employment legitimate use, 8 retention/erasure, 11/12
   rights for employees, proportionality.

### Alternates (swap in if you prefer)
- **Insurance** (claims data, profiling), **Telecom** (subscriber data, SDF),
  **Gaming** (children + monetisation), **Government/public sector** (s.7(b) State
  benefits, s.17 exemptions), **Travel/hospitality** (cross-border bookings).

---

## Decisions I need from you
1. **Depth/format** — analytical "read + reveal analysis & takeaways", or add an
   interactive layer (decision points), or let learners submit their own analysis
   (like assignments)?
2. **Which industries** — the 7 above as-is, a subset, or swap in alternates / add
   your own (e.g. a sector you specifically care about)?
3. **Reflection** — keep discussion questions for self-study only, or make them a
   submittable response?
4. **Count** — 7 enough, or more/fewer?

Tell me your picks (or "go with the recommendations") and I'll build it.
