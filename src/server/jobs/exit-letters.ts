import 'server-only';
import { remindLettersToApprove, sendDueLetters } from '@/server/exits/send-letters';

/** Approved relieving and experience letters whose last day has come. */
export const runExitLetters = () => sendDueLetters();

/** HR's daily nudge about letters still to approve. */
export const runExitLetterReminders = () => remindLettersToApprove();
