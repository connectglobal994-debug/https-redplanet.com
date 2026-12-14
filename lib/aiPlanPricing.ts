export const AI_PLAN_PRICING = {
  free: { monthly: { amountMinor: 0, label: '$0', periodDays: 30 }, annual: { amountMinor: 0, label: '$0', periodDays: 365 } },
  basic: { monthly: { amountMinor: 999, label: '$9.99', periodDays: 30 }, annual: { amountMinor: 9900, label: '$99', periodDays: 365 } },
  pro: { monthly: { amountMinor: 2000, label: '$20', periodDays: 30 }, annual: { amountMinor: 19900, label: '$199', periodDays: 365 } },
} as const;

export type AiPlanTier = keyof typeof AI_PLAN_PRICING;
