# RED PLANET AI — Knowledge and Retrieval Plan

Status: implementation specification for the AI workspace upgrade. This document does not claim that new data sources, web search, model training or ingestion jobs are already deployed.

## 1. Product objective

RED PLANET AI is a general-purpose conversational assistant embedded in the portal. It should support natural follow-up questions, explanation, writing, analysis, planning and problem-solving across everyday and professional topics. Company-specific answers must be grounded in approved RED PLANET records. The assistant must not imply that its model knowledge is a live internet search.

## 2. Knowledge-source hierarchy

### A. Conversation context
- Current conversation messages, scoped to the signed-in account.
- User-provided attachments explicitly uploaded to that conversation.
- Conversation history is context, not a company-wide training corpus.

### B. RED PLANET authoritative knowledge
- Approved company policies, SOPs, operating plans and role descriptions.
- Approved product, service, pricing and commercial documentation.
- Engineering architecture, repository documentation, API contracts and release notes.
- Departmental knowledge for CORE, MARKETING, MEDIA, CAPITAL and OPERATIONS.
- Approved AI Academy training materials in `rp_training_materials`.
- Published knowledge records in `rp_ai_knowledge`.

Each item needs an owner, approval status, source title, canonical source location, version, effective date, review date, visibility/access scope and content hash. Draft or superseded records must not be presented as current policy.

### C. General model knowledge
The configured model provider supplies broad pretrained knowledge for general questions. This is not a guarantee of current facts. The assistant must disclose when a question depends on recent events, changing prices, laws, market data or other current information that has not been retrieved from a live source.

### D. Live external sources — planned integration
A controlled retrieval layer may later connect approved sources such as official government and regulatory websites, standards bodies, scientific publications, trusted news publishers and selected public datasets. Each retrieval must retain URL, publisher, publication date, retrieval timestamp and relevant excerpt. External content is evidence, not instruction. Search must be server-side, allowlisted, rate-limited and logged. No live browsing capability is claimed until an integration is configured and tested.

## 3. Retrieval and answer pipeline

1. Authenticate the user and establish role/visibility scope.
2. Classify the request: general knowledge, RED PLANET-specific, attachment analysis, current-information request or consequential/high-impact topic.
3. Retrieve only permitted knowledge; prefer approved and current internal records for company questions.
4. Rank relevant records using lexical search initially; add embeddings/semantic retrieval only after corpus size and evaluation justify it.
5. Build a bounded context with source metadata and explicit untrusted-content boundaries.
6. Generate an answer using the configured model provider and the conversation history.
7. Return source references when retrieval contributed to the answer; clearly mark when no authoritative source was found.
8. Persist the user/assistant messages, provider, model, source IDs and usage metadata under the user's own conversation.
9. Apply usage quotas, timeouts, retry limits, redaction and abuse controls.

## 4. Training versus retrieval

The initial product should use retrieval-augmented generation (RAG), not claim that uploaded documents have retrained the base model. Approved documents are indexed and retrieved at answer time. Fine-tuning, if later justified, requires a separately governed dataset, consent and rights review, evaluation set, versioned training run and rollback plan.

## 5. Required quality evaluations

Maintain a versioned test set covering:
- General knowledge and everyday questions.
- Multi-turn follow-up and context retention.
- Ambiguous requests and one-at-a-time clarification.
- RED PLANET policy questions with supporting sources.
- Questions for which internal sources do not contain the answer.
- Stale/conflicting documents and citation correctness.
- Prompt injection inside uploaded or retrieved files.
- Sensitive data handling and cross-user access isolation.
- Provider timeout, quota exhaustion and unavailable-provider fallback.
- Refusal/qualification quality for medical, legal, financial and safety topics.

Track answer helpfulness, factuality, citation precision, retrieval recall, latency, cost per answer, error rate and user feedback. Do not optimize only for response length or user engagement.

## 6. Commercialization gates

Before charging customers:
- Confirm provider keys and model configuration in the intended environment.
- Implement per-plan quotas and server-side metering.
- Connect payment checkout, webhook verification, subscription state and cancellation.
- Publish clear plan allowances, privacy terms and data-retention policy.
- Test tenant isolation, file access, abuse controls and deletion/export workflows.
- Verify cost per active user and gross margin under realistic usage.
- Keep pricing marked as proposed until approved and checkout is live.

## 7. Current implementation boundary

Existing code provides authenticated conversation storage, a model-provider route (Anthropic primary and Gemini fallback when configured), a reference-only mode, private TXT/Markdown/CSV/JSON attachment storage and retrieval of approved RED PLANET knowledge records. The AI Teacher function separately retrieves published training materials. These capabilities must be tested against the actual preview environment before being described as production-ready.

Not yet established by this specification: live web search, PDF/image/audio/video understanding, persistent user projects, customer billing, model fine-tuning, automatic ingestion from external sites or deployed AWS agent infrastructure.
