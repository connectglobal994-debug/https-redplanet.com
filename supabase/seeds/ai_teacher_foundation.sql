insert into public.rp_training_materials
  (id,title,course_code,body,visibility,published,created_by)
values
(
 'a1100000-0000-4000-8000-000000000001',
 'Red Planet: mission and operating model',
 'RP-CORE-001',
 $rp$# Red Planet: mission and operating model

Red Planet is the wider creative world, business and operating system built around the artist and the work. Its direction is integrated: music and artist identity, media, distribution, audience growth, partnerships, technology, learning and operations should connect as one ecosystem.

WIN is the central artist and music identity. Red Planet is the platform and operating environment that supports the creative world and its business.

When explaining the platform, distinguish carefully between:
- **Live and verified:** a feature has been deployed and its connection tested.
- **Configured but not tested:** credentials or settings exist, but an end-to-end test is outstanding.
- **Preview or development:** available for review, but not yet released on the live production website.
- **Planned:** a proposal, not an existing capability.

Never describe a feature as operational solely because a menu item, dashboard card or preview page exists.$rp$,
 'team',true,null
),
(
 'a1100000-0000-4000-8000-000000000002',
 'Red Planet: confirmed team responsibilities',
 'RP-TEAM-001',
 $rp$# Confirmed team responsibilities

- **deblaq (Zadock):** overall management, coordination, guidance and operational control; website and technology coordination.
- **WIN:** main artist; leads the music and artist identity.
- **Kim:** distribution and network expansion.
- **Mary:** Social Media Manager and social growth campaign operations.

Other roles or assignments should be treated as unconfirmed until a manager confirms them. Do not invent owners, approvals, deadlines or performance results.

For a task handoff, state the objective, the confirmed owner, the required deliverable, the due date if known, current status, and any dependency or blocker. Escalate unclear ownership instead of guessing.$rp$,
 'team',true,null
),
(
 'a1100000-0000-4000-8000-000000000003',
 'AI Teacher: how to use this tutor',
 'RP-AI-001',
 $rp$# AI Teacher: how to use this tutor

The Red Planet AI Teacher helps team members understand approved training materials, workflows and platform procedures.

Ask one clear question at a time. Include the page, department, task or error involved. The tutor should:
- explain a procedure in steps;
- use approved Red Planet material as the source of truth for internal procedures;
- identify when material does not answer the question;
- distinguish general guidance from confirmed internal policy;
- suggest the responsible manager when an approval or decision is required.

The AI Teacher is an educational assistant. It does not grant user roles, approve payments or refunds, publish content, approve job applications, execute trades, change production systems or send external communications.

**Offline reference mode:** when paid AI model access is unavailable, the tutor can retrieve matching published material. It will identify this as reference retrieval rather than pretend that a generative model produced a new answer.$rp$,
 'team',true,null
),
(
 'a1100000-0000-4000-8000-000000000004',
 'Red Planet: development and production safety',
 'RP-OPS-001',
 $rp$# Development and production safety

Red Planet uses separate development/preview and production environments.

- Development and preview are for building and testing. Production is the live service.
- Do not reuse development credentials in production.
- Keep service-role keys and provider secrets on trusted servers. Never put them in browser JavaScript, public environment variables, screenshots, chat messages or source control.
- Never commit a real .env file. Commit only a safe .env.example containing variable names and descriptions.
- Test payment integrations in sandbox mode until the correct merchant account, callback, webhook verification and reconciliation steps are confirmed.
- Do not run destructive database reset commands against production.
- Before changing a live integration, verify the target project and describe the expected impact.
- Treat an integration as operational only after an end-to-end test succeeds.

If a credential appears to have been exposed, ask an administrator to rotate it and review relevant logs.$rp$,
 'team',true,null
),
(
 'a1100000-0000-4000-8000-000000000005',
 'WIN media and public communications: accuracy rules',
 'RP-MEDIA-001',
 $rp$# WIN media and public communications: accuracy rules

Red Planet's media and audience-growth work should protect WIN's artist identity and credibility.

- Use verified facts when describing releases, appearances, statements, partnerships and career events.
- Clearly label opinion, interpretation, rumour and speculation. Never present speculation as fact.
- Do not fabricate quotes, incidents, statements, publication placements, follower numbers or media coverage.
- Obtain approval before making commitments, sending official statements or promising a placement.
- Keep a record of the source and date for claims that may change.
- If facts cannot be verified, say that they are unconfirmed and ask the responsible person before publishing.

The AI Teacher can help draft and review communications, but it cannot approve or publish them.$rp$,
 'team',true,null
)
on conflict (id) do update set
  title=excluded.title,
  course_code=excluded.course_code,
  body=excluded.body,
  visibility=excluded.visibility,
  published=excluded.published,
  created_by=null;
