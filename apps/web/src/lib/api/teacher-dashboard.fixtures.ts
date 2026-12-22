import type { TeacherEarnings } from '@ma3afer/shared';

export const emptyTeacherEarnings: TeacherEarnings = {
  pendingPiasters: 0,
  availablePiasters: 0,
  withdrawnPiasters: 0,
  minimumPayoutPiasters: null,
  requestedPiasters: 0,
  spendablePiasters: 0,
  payoutRequests: [],
  batchDeductionsPiasters: 0,
  sales: [],
};
