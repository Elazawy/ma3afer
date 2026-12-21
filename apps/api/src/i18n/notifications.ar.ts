import { formatPiastersToEgpString, type Piasters } from '@ma3afer/shared';

// Render the same localized content for both channels at event time.
export const notificationMessagesAr = {
  subject: 'إشعار من معافر',
  walletTopUp: (amount: Piasters) => ({
    messageAr: `تم شحن محفظتك بمبلغ ${formatPiastersToEgpString(amount)} ج.م.`,
    linkLabelAr: 'عرض سجل المحفظة',
  }),
};
