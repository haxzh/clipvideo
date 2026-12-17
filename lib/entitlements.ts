export type EntitlementInput = {
  fileSizeBytes: number;
  clipCount: number;
  mode: 'fast' | 'accurate';
  usedClipsToday?: number;
  usedSplitsToday?: number;
};

export type EntitlementPlan = {
  maxFileSizeBytes: number;
  dailyClipLimit: number;
  dailySplitLimit?: number;
  modes: string[];
};

export function checkEntitlement(plan: EntitlementPlan, input: EntitlementInput) {
  if (input.fileSizeBytes > plan.maxFileSizeBytes) {
    return { allowed: false, reason: 'This file exceeds your plan file-size limit.' };
  }
  const usedClips = input.usedClipsToday ?? 0;
  if (usedClips + input.clipCount > plan.dailyClipLimit) {
    return { allowed: false, reason: 'This split exceeds your daily clip limit.' };
  }
  if (
    typeof plan.dailySplitLimit === 'number' &&
    typeof input.usedSplitsToday === 'number' &&
    input.usedSplitsToday + 1 > plan.dailySplitLimit
  ) {
    return { allowed: false, reason: 'You have reached your daily split limit.' };
  }
  if (!plan.modes.includes(input.mode)) {
    return { allowed: false, reason: 'Accurate cut is not included in your plan.' };
  }
  return { allowed: true, reason: null };
}
