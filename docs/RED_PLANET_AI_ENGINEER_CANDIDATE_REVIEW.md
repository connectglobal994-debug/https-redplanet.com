# RED PLANET AI Engineer — Public Portfolio Longlist & Technical Shortlist

**Research date:** 5 December 2026  
**Target:** Applied AI engineer who can build production RAG/agents, backend integrations, evaluation, data pipelines and secure AI products for RED PLANET.  
**Important:** This is a public-evidence screen, not a background check or a verified assessment of employment history. GitHub stars, profile claims and portfolio claims are not proof of production performance. No candidate has been contacted or interviewed.

## 1. Screening rubric

- Production engineering / end-to-end delivery: 30%
- AI systems: RAG, agents, tool use, evaluation, safety: 25%
- Backend, data and deployment: 20%
- Security, testing, reliability and observability: 15%
- Fit to RED PLANET use cases: 10%

For the three interview candidates, require a paid, time-boxed practical assessment with the same brief and scoring rubric. Ask candidates to explain architecture, tests, failure modes, cost, access control and deployment—not just demonstrate a chatbot.

## 2. Top three to invite for technical assessment

### A. Moses Yebei — Nairobi, Kenya
- Public portfolio: https://moses-y.github.io/
- GitHub: https://github.com/Moses-Y
- Public evidence: portfolio describes Glossa, a knowledge graph and analysis system over approximately 1,440 open-source repositories, with repository census, dependency/module graph, OSV dependency matching, 62 hygiene checks, deterministic grading and semantic relationships. The portfolio describes 56 scripts and 188 assertions across 11 suites.
- RED PLANET fit: strongest visible alignment to internal AI portal, departmental knowledge graph/RAG, repository intelligence, AI governance, secure retrieval and engineering quality reporting.
- Main uncertainty: validate the live code, data refresh reliability, test suite and whether the public metrics are reproducible. His own portfolio says he is open to new projects; availability and rate still need direct confirmation.
- Assessment focus: build a small department-scoped knowledge retrieval service with citations, access filters, ingestion tests and evaluation.

### B. Cyprian Tinashe Aarons — Zimbabwe / remote
- GitHub: https://github.com/cypriantinasheaarons
- Portfolio: https://cyprian.topiax.xyz
- Public profile describes a Senior Applied AI Engineer / Forward Deployed Engineer focused on production RAG, LangGraph, LLM evaluations and agentic systems, and states prior CTO experience at AfricAI with 20K+ users.
- RED PLANET fit: potentially strong senior builder for multi-agent workflows, model evaluation, production AI integration and technical leadership.
- Main uncertainty: current accessible public evidence found in this screen is primarily profile/portfolio claims; independently inspect selected repositories, commit history, tests, deployment evidence and references before ranking above other candidates.
- Assessment focus: design and implement a reliable tool-using agent with approval gates, traceability, retries and a red-team test set.

### C. Theophilus Korir — Nairobi, Kenya
- Portfolio: https://cyber-punk-portfolio-alpha.vercel.app/
- Public portfolio describes WavLM Base fine-tuning (300M parameters), a Kenya-specific audio corpus, a TikTok auto-captioning pipeline using Android/Termux, ffmpeg and OpenAI Vision, and a fintech B2B communication platform reported as a Kenya Buildathon first-place project.
- RED PLANET fit: strongest specific overlap with music/audio intelligence, content automation, speech AI, mobile workflows and practical product building.
- Main uncertainty: claims about production usage, award, model metrics and shipped systems require code review, demo and references. Confirm the public GitHub link and repository ownership during screening.
- Assessment focus: implement a media ingestion/transcription/caption pipeline with asynchronous jobs, quality metrics, failure recovery and privacy controls.

**Shortlist decision:** Invite these three to the same practical assessment. Do not make a final hire decision from public profile evidence alone.

## 3. Additional candidates reviewed (longlist)

| Candidate | Public profile / evidence | Potential RED PLANET contribution | Screening concern |
|---|---|---|---|
| Kwabena Obeng — Accra, Ghana | https://www.kwabenaobeng.com/ · GitHub https://github.com/i-ninte · public grad-agent MCP project and Twi–English models | MCP tools, African-language AI, RAG, agent workflows and applied NLP | Verify shipped products, code quality, evaluation and availability |
| Simon Njoroge — Kenya | https://github.com/Simon-Njoroge · public profile describes legal document intelligence, RAG and evaluation harnesses | Departmental knowledge assistants, document intelligence and evaluation | Public profile describes current work; validate repository ownership and depth |
| Joe Njengah — Nairobi, Kenya | https://github.com/njengah · profile describes AI infrastructure, agentic systems, MCP integrations and testing tooling | AI platform architecture, developer tools, RAG and agent evaluation | Identify and inspect concrete maintained AI repositories and production references |
| Joseph Gitau — Nairobi, Kenya | https://github.com/josephgitau · profile describes Nairobi property intelligence, geospatial/OCR and ML product pipelines | Real-estate intelligence, data pipelines, document AI and dashboards | Validate deployed project, model evaluation and backend maturity |
| Stephen Kolesh (Kolesh jr) — Nairobi, Kenya | https://github.com/koleshjr · public NLP, ASR, computer vision and data-science project collections | Speech/audio AI for Music/TV, NLP and computer vision | Portfolio repositories need code-level review; some stronger work is described as private |
| Cynthia Omovoiye — Nigeria | https://github.com/CynthiaOmovoiye · public profile describes Recall Lab for memory strategies in long-running LLM agents | Agent memory, retrieval, evaluation and safer agent behavior | Inspect repository maturity, test coverage and end-to-end product delivery |
| Martin Mwiti — Nairobi, Kenya | https://github.com/MartinMwiti · public projects include recommendation engine, deployment and algorithmic trading ML | Recommendation systems, applied ML and data engineering | Public portfolio appears less directly aligned with modern RAG/agent infrastructure |
| James Kilonzo — Nairobi, Kenya | https://github.com/ex-rnd · profile describes agentic AI and full-stack systems | Full-stack AI product implementation | Need stronger public AI repository evidence and independent references |
| Mashel Odera — Nairobi, Kenya | https://github.com/iamMashel · profile describes RLHF/SFT, multimodal evaluation and agentic applications | Model evaluation, data annotation/training and applied agents | Verify public code and actual production model-training contribution |

## 4. Practical assessment brief (same for all three)

**Task:** Build a department-scoped Red Planet knowledge assistant.

Deliver:
1. A small ingestion pipeline for PDF/Markdown files with checksum, metadata, versioning and document approval state.
2. Retrieval with department/user access filtering before prompt construction.
3. Answer citations that resolve to source document and section/page.
4. A small evaluation set of at least 20 questions including unanswerable and cross-department access attempts.
5. Automated tests for authorization, ingestion, retrieval and prompt-injection resistance.
6. A working demo, setup instructions, architecture diagram and known limitations.
7. Cost/latency measurements and a plan for production deployment.

**Scoring:** Security and access control 25%; correctness/citations 20%; architecture and maintainability 20%; tests/evaluation 15%; product UX and demo 10%; cost/observability 10%.

**Red flags:** hard-coded secrets, public document buckets, client-side access decisions, no tests, no source citations, model-generated claims without retrieval evidence, unsafe tools, fake metrics or copied tutorial code presented as original work.

## 5. Interview questions

- Walk through a repository you personally built. Which commits and modules were yours?
- Show a failing test or production incident and explain how you diagnosed it.
- How do you enforce document-level authorization in RAG before retrieval?
- How do you evaluate hallucination, retrieval misses and prompt injection?
- How would you control model cost across 10 departments and 100 staff?
- How would you deploy and monitor an agent that can call external tools?
- What should never be automated without human approval?
- Can you complete the paid practical task, and what time commitment/rate do you require?

## 6. Hiring recommendation

Do not hire three people immediately. First invite the shortlist to interviews and paid practical assessments. If only one hire is possible, prioritize a senior applied AI/platform engineer who can own architecture, backend, security, evaluations and delivery. Use a second specialist later for speech/audio or African-language models once the core platform is stable.
