import type { NextStep, OrderWarning, StepAction } from "@/types/domain";

/** Helpers for the next step and warnings of an order. The API decides both; nothing here does. */

interface Notes {
  nextStep?: NextStep;
  warnings?: OrderWarning[];
}

/** Something for the signed-in person: a warning, or a next step they have to do. */
export const needsYou = (o: Notes): boolean =>
  !!o.nextStep?.isYours || !!o.warnings?.length;

/** The same in one line of words, for a tooltip. */
export const stepText = (o: Notes): string =>
  [
    ...(o.warnings ?? []).map((w) => w.title),
    ...(o.nextStep ? [`Next step: ${o.nextStep.title}`] : []),
  ].join(". ");

/** The screen a button opens, or null when it works on the order's own page. */
export function screenOf(action: StepAction, orderId: string): string | null {
  switch (action) {
    case "edit_order":
      return `new-order-${orderId}`;
    case "start_visit":
    case "record_results":
    case "correct_results":
      return `test-${orderId}`;
    case "write_report":
    case "add_diagnosis":
      return `diagnosis-${orderId}`;
    default:
      return null;
  }
}

/** Buttons that open a dialog, so one pressed elsewhere may open it. The rest save at once. */
const OPENS_DIALOG: StepAction[] = [
  "move_visit",
  "move_to_today",
  "mark_preparation_given",
  "upload_hearing_test",
  "record_no_show",
];

let requested: { orderId: string; action: StepAction } | null = null;

/**
 * For a button in a list or on the schedule: remembers it, in memory only, until the order's page opens.
 * Returns the screen to go to.
 */
export function requestAction(action: StepAction, orderId: string): string {
  const screen = screenOf(action, orderId);
  requested =
    !screen && OPENS_DIALOG.includes(action) ? { orderId, action } : null;
  return screen ?? `order-${orderId}`;
}

/** The button pressed for this order, once. */
export function takeRequestedAction(orderId: string): StepAction | null {
  const action = requested?.orderId === orderId ? requested.action : null;
  requested = null;
  return action;
}
