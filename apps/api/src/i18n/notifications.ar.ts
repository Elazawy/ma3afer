import { formatPiastersToEgpString, type Piasters } from '@ma3afer/shared';

// Render the same localized content for both channels at event time.
export const notificationMessagesAr = {
  subject: 'إشعار من معافر',
  lectureAnswer: {
    messageAr: 'أجاب المعلم عن سؤالك في المحاضرة.',
    linkLabelAr: 'عرض الإجابة',
  },
  lecturePublished: (course: string, lecture: string) => ({
    messageAr: `نُشرت محاضرة جديدة «${lecture}» في كورس «${course}».`,
    linkLabelAr: 'عرض الكورس',
  }),
  teacherApplicationApproved: {
    messageAr: 'تم قبول طلب انضمامك كمعلم في معافر.',
    linkLabelAr: 'فتح لوحة تحكم المعلم',
  },
  teacherApplicationRejected: {
    messageAr: 'تم رفض طلب انضمامك كمعلم في معافر.',
    linkLabelAr: 'عرض سبب الرفض وتعديل الطلب',
  },
  walletTopUp: (amount: Piasters) => ({
    messageAr: `تم شحن محفظتك بمبلغ ${formatPiastersToEgpString(amount)} ج.م.`,
    linkLabelAr: 'عرض سجل المحفظة',
  }),
};
