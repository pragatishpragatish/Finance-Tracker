/** Quarterly reminder anchors: Jan 1, Mar 1, Jun 1, Sep 1 */
const REMINDER_ANCHORS = [
  { month: 1, label: "January" },
  { month: 3, label: "March" },
  { month: 6, label: "June" },
  { month: 9, label: "September" },
] as const;

export type InvestmentReminderPeriod = {
  key: string;
  label: string;
  startDate: Date;
};

/** Returns the active quarterly reminder period for a given date, if any anchor has passed this year */
export function getActiveInvestmentReminderPeriod(
  now = new Date()
): InvestmentReminderPeriod | null {
  const year = now.getFullYear();
  let active: InvestmentReminderPeriod | null = null;

  for (const anchor of REMINDER_ANCHORS) {
    const startDate = new Date(year, anchor.month - 1, 1);
    startDate.setHours(0, 0, 0, 0);
    if (now >= startDate) {
      active = {
        key: `${year}-${String(anchor.month).padStart(2, "0")}`,
        label: anchor.label,
        startDate,
      };
    }
  }

  return active;
}

export function getNextInvestmentReminderDate(now = new Date()): Date {
  const year = now.getFullYear();
  const candidates = REMINDER_ANCHORS.map(
    (anchor) => new Date(year, anchor.month - 1, 1)
  );

  const upcoming = candidates.find((date) => date > now);
  if (upcoming) return upcoming;

  return new Date(year + 1, 0, 1);
}
