import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcademicCatalogResponse } from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  SelectTeacherPathResult,
  SubmitStudentOnboardingResult,
} from '@/lib/api/onboarding';
import { OnboardingFlow } from './OnboardingFlow';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchAcademicCatalog =
  vi.fn<() => Promise<AcademicCatalogResponse>>();
const mockSubmitStudentOnboarding =
  vi.fn<() => Promise<SubmitStudentOnboardingResult>>();
const mockSelectTeacherPath = vi.fn<() => Promise<SelectTeacherPathResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  fetchAcademicCatalog: () => mockFetchAcademicCatalog(),
  submitStudentOnboarding: (...args: unknown[]) =>
    (
      mockSubmitStudentOnboarding as (
        ...a: unknown[]
      ) => Promise<SubmitStudentOnboardingResult>
    )(...args),
  selectTeacherPath: () => mockSelectTeacherPath(),
}));

const sampleCatalog: AcademicCatalogResponse = {
  grades: [
    {
      id: '10000000-0000-4000-8000-000000000001',
      slug: 'secondary-1',
      nameAr: 'الصف الأول الثانوي',
      sortOrder: 1,
      tracks: [
        {
          id: '20000000-0000-4000-8000-000000000001',
          slug: 'general',
          nameAr: 'عام',
          system: 'GENERAL_SECONDARY',
          sortOrder: 1,
        },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      slug: 'secondary-2',
      nameAr: 'الصف الثاني الثانوي',
      sortOrder: 2,
      tracks: [
        {
          id: '20000000-0000-4000-8000-000000000002',
          slug: 'scientific',
          nameAr: 'علمي',
          system: 'GENERAL_SECONDARY',
          sortOrder: 1,
        },
        {
          id: '20000000-0000-4000-8000-000000000007',
          slug: 'baccalaureate-medicine-life-sciences',
          nameAr: 'مسار الطب وعلوم الحياة',
          system: 'BACCALAUREATE',
          sortOrder: 3,
        },
        {
          id: '20000000-0000-4000-8000-000000000008',
          slug: 'baccalaureate-engineering-cs',
          nameAr: 'مسار الهندسة وعلوم الحاسب',
          system: 'BACCALAUREATE',
          sortOrder: 4,
        },
        {
          id: '20000000-0000-4000-8000-000000000009',
          slug: 'baccalaureate-business',
          nameAr: 'مسار الأعمال',
          system: 'BACCALAUREATE',
          sortOrder: 5,
        },
        {
          id: '20000000-0000-4000-8000-000000000010',
          slug: 'baccalaureate-arts-humanities',
          nameAr: 'مسار الآداب والفنون',
          system: 'BACCALAUREATE',
          sortOrder: 6,
        },
      ],
    },
  ],
};

describe('OnboardingFlow', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockReplace.mockReset();
    mockFetchCurrentSession.mockReset();
    mockFetchAcademicCatalog.mockReset();
    mockSubmitStudentOnboarding.mockReset();
    mockSelectTeacherPath.mockReset();

    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@mo3afer.com',
        displayName: 'طالب',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      },
    });
    mockFetchAcademicCatalog.mockResolvedValue(sampleCatalog);
  });

  it('shows 4 Baccalaureate tracks for 2nd Secondary, rejects invalid Egyptian phones, and submits valid Student onboarding', async () => {
    mockSubmitStudentOnboarding.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@mo3afer.com',
          displayName: 'أحمد محمد علي',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
        profile: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          fullNameAr: 'أحمد محمد علي',
          phone: '+201012345678',
          phoneVerified: false,
          parentPhone: '+201198765432',
          governorate: 'CAIRO',
          governorateNameAr: 'القاهرة',
          grade: {
            id: '10000000-0000-4000-8000-000000000002',
            slug: 'secondary-2',
            nameAr: 'الصف الثاني الثانوي',
            sortOrder: 2,
          },
          track: {
            id: '20000000-0000-4000-8000-000000000007',
            slug: 'baccalaureate-medicine-life-sciences',
            nameAr: 'مسار الطب وعلوم الحياة',
            system: 'BACCALAUREATE',
            sortOrder: 3,
          },
          createdAt: '2026-12-11T10:00:00.000Z',
          updatedAt: '2026-12-11T10:00:00.000Z',
        },
        registeredDevicesCount: 1,
        maxRegisteredDevices: 2,
      },
    });

    render(<OnboardingFlow messages={messages} />);

    const gradeSelect = await screen.findByLabelText(
      messages.onboarding.studentForm.gradeLabel,
    );
    fireEvent.change(gradeSelect, {
      target: { value: '10000000-0000-4000-8000-000000000002' },
    });

    expect(
      screen.getByRole('option', { name: 'مسار الطب وعلوم الحياة' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'مسار الهندسة وعلوم الحاسب' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'مسار الأعمال' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'مسار الآداب والفنون' }),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.fullNameLabel),
      { target: { value: 'أحمد محمد علي' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.phoneLabel),
      { target: { value: '01312345678' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.parentPhoneLabel),
      { target: { value: '01198765432' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.trackLabel),
      { target: { value: '20000000-0000-4000-8000-000000000007' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.governorateLabel),
      { target: { value: 'CAIRO' } },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: messages.onboarding.studentForm.submitCta,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/010|011/);
    expect(mockSubmitStudentOnboarding).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.phoneLabel),
      { target: { value: '01012345678' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.onboarding.studentForm.submitCta,
      }),
    );

    await waitFor(() => {
      expect(mockSubmitStudentOnboarding).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
  });

  it('routes prospective Teachers to /teacher/apply when confirming Teacher path', async () => {
    mockSelectTeacherPath.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'teacher@mo3afer.com',
          displayName: 'معلم',
          avatarUrl: null,
          role: 'TEACHER',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
        nextRoute: '/teacher/apply',
      },
    });

    render(<OnboardingFlow messages={messages} />);

    const teacherButton = await screen.findByRole('button', {
      name: new RegExp(messages.onboarding.teacherPathTitle),
    });
    fireEvent.click(teacherButton);

    fireEvent.click(
      screen.getByRole('button', {
        name: messages.onboarding.teacherConfirm.confirmCta,
      }),
    );

    await waitFor(() => {
      expect(mockSelectTeacherPath).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('bypasses onboarding for Admin users by redirecting to /admin', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440099',
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول',
        avatarUrl: null,
        role: 'ADMIN',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      },
    });

    render(<OnboardingFlow messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/admin');
    });
  });

  it('disables the track selector with a clear Arabic hint when a selected Grade has no paired Tracks, and reflects newly saved Admin choices', async () => {
    mockFetchAcademicCatalog.mockResolvedValueOnce({
      grades: [
        {
          id: '10000000-0000-4000-8000-000000000011',
          slug: 'prep-empty',
          nameAr: 'الصف التمهيدي بدون شعب',
          sortOrder: 1,
          tracks: [],
        },
        {
          id: '10000000-0000-4000-8000-000000000012',
          slug: 'prep-ready',
          nameAr: 'الصف المعدّل إدارياً',
          sortOrder: 2,
          tracks: [
            {
              id: '20000000-0000-4000-8000-000000000022',
              slug: 'track-edited',
              nameAr: 'مسار مضاف حديثاً',
              system: 'BACCALAUREATE',
              sortOrder: 1,
            },
          ],
        },
      ],
    });
    mockSubmitStudentOnboarding.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@mo3afer.com',
          displayName: 'كريم أحمد',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
        profile: {
          id: '550e8400-e29b-41d4-a716-446655440005',
          fullNameAr: 'كريم أحمد',
          phone: '+201012345678',
          phoneVerified: false,
          parentPhone: '+201198765432',
          governorate: 'CAIRO',
          governorateNameAr: 'القاهرة',
          grade: {
            id: '10000000-0000-4000-8000-000000000012',
            slug: 'prep-ready',
            nameAr: 'الصف المعدّل إدارياً',
            sortOrder: 2,
          },
          track: {
            id: '20000000-0000-4000-8000-000000000022',
            slug: 'track-edited',
            nameAr: 'مسار مضاف حديثاً',
            system: 'BACCALAUREATE',
            sortOrder: 1,
          },
          createdAt: '2026-12-12T10:00:00.000Z',
          updatedAt: '2026-12-12T10:00:00.000Z',
        },
        registeredDevicesCount: 1,
        maxRegisteredDevices: 2,
      },
    });

    render(<OnboardingFlow messages={messages} />);

    const gradeSelect = await screen.findByLabelText(
      messages.onboarding.studentForm.gradeLabel,
    );
    fireEvent.change(gradeSelect, {
      target: { value: '10000000-0000-4000-8000-000000000011' },
    });

    const trackSelect = screen.getByLabelText(
      messages.onboarding.studentForm.trackLabel,
    ) as HTMLSelectElement;
    expect(trackSelect).toBeDisabled();
    expect(trackSelect).toHaveTextContent(
      messages.onboarding.studentForm.noTracksForGradeHint,
    );

    // Switch to the updated Grade with the newly paired Track and submit
    fireEvent.change(gradeSelect, {
      target: { value: '10000000-0000-4000-8000-000000000012' },
    });
    expect(trackSelect).not.toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'مسار مضاف حديثاً' }),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.fullNameLabel),
      { target: { value: 'كريم أحمد' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.phoneLabel),
      { target: { value: '01012345678' } },
    );
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.parentPhoneLabel),
      { target: { value: '01198765432' } },
    );
    fireEvent.change(trackSelect, {
      target: { value: '20000000-0000-4000-8000-000000000022' },
    });
    fireEvent.change(
      screen.getByLabelText(messages.onboarding.studentForm.governorateLabel),
      { target: { value: 'CAIRO' } },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: messages.onboarding.studentForm.submitCta,
      }),
    );

    await waitFor(() => {
      expect(mockSubmitStudentOnboarding).toHaveBeenCalledWith(
        {
          fullNameAr: 'كريم أحمد',
          phone: '+201012345678',
          parentPhone: '+201198765432',
          gradeId: '10000000-0000-4000-8000-000000000012',
          trackId: '20000000-0000-4000-8000-000000000022',
          governorate: 'CAIRO',
        },
        { baseUrl: undefined },
      );
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
  });
});
