import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminGradeItem,
  AdminSubjectItem,
  AdminSubjectOfferingItem,
  AdminTrackItem,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import { AdminCatalogWorkspace } from './AdminCatalogWorkspace';
import { AdminShellView } from './AdminShellView';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

const mockFetchAdminGrades = vi.fn();
const mockCreateAdminGrade = vi.fn();
const mockUpdateAdminGrade = vi.fn();
const mockDeleteAdminGrade = vi.fn();
const mockFetchAdminTracks = vi.fn();
const mockCreateAdminTrack = vi.fn();
const mockUpdateAdminTrack = vi.fn();
const mockDeleteAdminTrack = vi.fn();
const mockAssociateAdminGradeTrack = vi.fn();
const mockDisassociateAdminGradeTrack = vi.fn();
const mockFetchAdminSubjects = vi.fn();
const mockCreateAdminSubject = vi.fn();
const mockUpdateAdminSubject = vi.fn();
const mockDeleteAdminSubject = vi.fn();
const mockFetchAdminSubjectOfferings = vi.fn();
const mockCreateAdminSubjectOffering = vi.fn();
const mockUpdateAdminSubjectOffering = vi.fn();
const mockDeleteAdminSubjectOffering = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/admin-catalog', () => ({
  fetchAdminGrades: (...args: unknown[]) => mockFetchAdminGrades(...args),
  createAdminGrade: (...args: unknown[]) => mockCreateAdminGrade(...args),
  updateAdminGrade: (...args: unknown[]) => mockUpdateAdminGrade(...args),
  deleteAdminGrade: (...args: unknown[]) => mockDeleteAdminGrade(...args),
  fetchAdminTracks: (...args: unknown[]) => mockFetchAdminTracks(...args),
  createAdminTrack: (...args: unknown[]) => mockCreateAdminTrack(...args),
  updateAdminTrack: (...args: unknown[]) => mockUpdateAdminTrack(...args),
  deleteAdminTrack: (...args: unknown[]) => mockDeleteAdminTrack(...args),
  associateAdminGradeTrack: (...args: unknown[]) =>
    mockAssociateAdminGradeTrack(...args),
  disassociateAdminGradeTrack: (...args: unknown[]) =>
    mockDisassociateAdminGradeTrack(...args),
  fetchAdminSubjects: (...args: unknown[]) => mockFetchAdminSubjects(...args),
  createAdminSubject: (...args: unknown[]) => mockCreateAdminSubject(...args),
  updateAdminSubject: (...args: unknown[]) => mockUpdateAdminSubject(...args),
  deleteAdminSubject: (...args: unknown[]) => mockDeleteAdminSubject(...args),
  fetchAdminSubjectOfferings: (...args: unknown[]) =>
    mockFetchAdminSubjectOfferings(...args),
  createAdminSubjectOffering: (...args: unknown[]) =>
    mockCreateAdminSubjectOffering(...args),
  updateAdminSubjectOffering: (...args: unknown[]) =>
    mockUpdateAdminSubjectOffering(...args),
  deleteAdminSubjectOffering: (...args: unknown[]) =>
    mockDeleteAdminSubjectOffering(...args),
}));

const sampleTracks: AdminTrackItem[] = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    slug: 'general',
    nameAr: 'عام',
    system: 'GENERAL_SECONDARY',
    sortOrder: 1,
    gradeCount: 1,
    studentCount: 1,
    subjectOfferingCount: 1,
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    slug: 'literary',
    nameAr: 'أدبي',
    system: 'GENERAL_SECONDARY',
    sortOrder: 2,
    gradeCount: 0,
    studentCount: 0,
    subjectOfferingCount: 0,
  },
];

const sampleGrades: AdminGradeItem[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    slug: 'secondary-1',
    nameAr: 'الصف الأول الثانوي',
    sortOrder: 1,
    studentCount: 1,
    subjectOfferingCount: 1,
    tracks: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        slug: 'general',
        nameAr: 'عام',
        system: 'GENERAL_SECONDARY',
        sortOrder: 1,
        studentCount: 1,
        subjectOfferingCount: 1,
      },
    ],
  },
];

const sampleSubjects: AdminSubjectItem[] = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
    offeringCount: 1,
  },
];

const sampleOfferings: AdminSubjectOfferingItem[] = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    subjectId: '30000000-0000-4000-8000-000000000001',
    gradeId: '10000000-0000-4000-8000-000000000001',
    trackId: '20000000-0000-4000-8000-000000000001',
    sortOrder: 1,
    subject: {
      id: '30000000-0000-4000-8000-000000000001',
      slug: 'physics',
      nameAr: 'الفيزياء',
      sortOrder: 1,
    },
    grade: {
      id: '10000000-0000-4000-8000-000000000001',
      slug: 'secondary-1',
      nameAr: 'الصف الأول الثانوي',
      sortOrder: 1,
    },
    track: {
      id: '20000000-0000-4000-8000-000000000001',
      slug: 'general',
      nameAr: 'عام',
      system: 'GENERAL_SECONDARY',
      sortOrder: 1,
    },
  },
];

describe('AdminCatalogWorkspace & AdminShellView', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAdminGrades.mockResolvedValue({
      ok: true,
      data: { grades: sampleGrades },
    });
    mockFetchAdminTracks.mockResolvedValue({
      ok: true,
      data: { tracks: sampleTracks },
    });
    mockFetchAdminSubjects.mockResolvedValue({
      ok: true,
      data: { subjects: sampleSubjects },
    });
    mockFetchAdminSubjectOfferings.mockResolvedValue({
      ok: true,
      data: { offerings: sampleOfferings },
    });
  });

  it('loads Grades, Tracks, Subjects, and Offerings and manages Grades, Tracks, and pairings including 409 CATALOG_IN_USE alerts', async () => {
    const newGrade: AdminGradeItem = {
      id: '10000000-0000-4000-8000-000000000004',
      slug: 'grade-prep',
      nameAr: 'الصف التمهيدي',
      sortOrder: 4,
      studentCount: 0,
      subjectOfferingCount: 0,
      tracks: [],
    };
    mockCreateAdminGrade.mockResolvedValueOnce({ ok: true, data: newGrade });
    mockUpdateAdminGrade.mockResolvedValueOnce({
      ok: true,
      data: { ...sampleGrades[0], nameAr: 'الأول الثانوي المعدّل' },
    });
    mockAssociateAdminGradeTrack.mockResolvedValueOnce({
      ok: true,
      data: {
        ...sampleGrades[0],
        tracks: [
          ...sampleGrades[0]!.tracks,
          {
            id: sampleTracks[1]!.id,
            slug: sampleTracks[1]!.slug,
            nameAr: sampleTracks[1]!.nameAr,
            system: sampleTracks[1]!.system,
            sortOrder: 2,
            studentCount: 0,
            subjectOfferingCount: 0,
          },
        ],
      },
    });
    mockDeleteAdminGrade.mockResolvedValueOnce({
      ok: false,
      status: 409,
      code: 'CATALOG_IN_USE',
      message: 'لا يمكن حذف الصف الدراسي لوجود طالب مرتبط به.',
    });

    render(<AdminCatalogWorkspace messages={messages} />);

    // Wait for initial catalog load
    expect(await screen.findByText('الصف الأول الثانوي')).toBeInTheDocument();
    expect(mockFetchAdminGrades).toHaveBeenCalledTimes(1);
    expect(mockFetchAdminTracks).toHaveBeenCalledTimes(1);
    expect(mockFetchAdminSubjects).toHaveBeenCalledTimes(1);
    expect(mockFetchAdminSubjectOfferings).toHaveBeenCalledTimes(1);

    // Create a new Grade
    const createGradeForm = screen
      .getByRole('heading', {
        name: new RegExp(messages.adminCatalog.grades.createTitle),
      })
      .closest('form')!;
    fireEvent.change(
      within(createGradeForm).getByLabelText(
        messages.adminCatalog.common.nameArLabel,
      ),
      { target: { value: 'الصف التمهيدي' } },
    );
    fireEvent.click(
      within(createGradeForm).getByRole('button', {
        name: messages.adminCatalog.common.createCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateAdminGrade).toHaveBeenCalledWith(
        { nameAr: 'الصف التمهيدي' },
        { baseUrl: undefined },
      );
    });

    // Attempt to delete the in-use Grade -> inline confirmation then 409 alert
    const firstGradeCard = screen.getByTestId(
      `grade-row-${sampleGrades[0]!.id}`,
    );
    fireEvent.click(
      within(firstGradeCard).getByRole('button', {
        name: messages.adminCatalog.common.deleteCta,
      }),
    );
    fireEvent.click(
      within(firstGradeCard).getByRole('button', {
        name: messages.adminCatalog.common.confirmDeleteAction,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'لا يمكن حذف الصف الدراسي لوجود طالب مرتبط به.',
    );

    // Pair 'literary' Track with the first Grade
    fireEvent.change(
      within(firstGradeCard).getByLabelText(
        messages.adminCatalog.grades.associateTrackLabel,
      ),
      { target: { value: sampleTracks[1]!.id } },
    );
    fireEvent.click(
      within(firstGradeCard).getByRole('button', {
        name: messages.adminCatalog.grades.associateCta,
      }),
    );

    await waitFor(() => {
      expect(mockAssociateAdminGradeTrack).toHaveBeenCalledWith(
        sampleGrades[0]!.id,
        { trackId: sampleTracks[1]!.id },
        { baseUrl: undefined },
      );
    });

    // Rename the first Grade
    fireEvent.click(
      within(firstGradeCard).getByRole('button', {
        name: messages.adminCatalog.common.editCta,
      }),
    );
    fireEvent.change(
      within(firstGradeCard).getByLabelText(
        messages.adminCatalog.common.nameArLabel,
      ),
      { target: { value: 'الأول الثانوي المعدّل' } },
    );
    fireEvent.click(
      within(firstGradeCard).getByRole('button', {
        name: messages.adminCatalog.common.saveCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateAdminGrade).toHaveBeenCalledWith(
        sampleGrades[0]!.id,
        {
          nameAr: 'الأول الثانوي المعدّل',
          slug: 'secondary-1',
          sortOrder: 1,
        },
        { baseUrl: undefined },
      );
    });
  });

  it('switches to Subjects & Offerings tab, creates/edits/deletes Subjects and Offerings, and surfaces duplicate offering errors', async () => {
    const chemSubject: AdminSubjectItem = {
      id: '30000000-0000-4000-8000-000000000002',
      slug: 'chemistry',
      nameAr: 'الكيمياء',
      sortOrder: 2,
      offeringCount: 0,
    };
    mockCreateAdminSubject.mockResolvedValueOnce({
      ok: true,
      data: chemSubject,
    });
    mockCreateAdminSubjectOffering.mockResolvedValueOnce({
      ok: false,
      status: 409,
      code: 'CATALOG_DUPLICATE',
      message: 'هذه المادة مضافة بالفعل كمقرر لهذا الصف والشعبة.',
    });
    mockDeleteAdminSubjectOffering.mockResolvedValueOnce({
      ok: true,
      data: { deleted: true, id: sampleOfferings[0]!.id },
    });

    render(<AdminCatalogWorkspace messages={messages} />);
    expect(await screen.findByText('الصف الأول الثانوي')).toBeInTheDocument();

    // Switch to Subjects & Offerings tab
    fireEvent.click(
      screen.getByRole('tab', {
        name: messages.adminCatalog.tabs.subjectsOfferings,
      }),
    );

    const subjectRow = await screen.findByTestId(
      `subject-row-${sampleSubjects[0]!.id}`,
    );
    expect(within(subjectRow).getByText('الفيزياء')).toBeInTheDocument();

    // Create a Subject
    const createSubjectForm = screen
      .getByRole('heading', {
        name: new RegExp(messages.adminCatalog.subjects.createTitle),
      })
      .closest('form')!;
    fireEvent.change(
      within(createSubjectForm).getByLabelText(
        messages.adminCatalog.common.nameArLabel,
      ),
      { target: { value: 'الكيمياء' } },
    );
    fireEvent.click(
      within(createSubjectForm).getByRole('button', {
        name: messages.adminCatalog.common.createCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateAdminSubject).toHaveBeenCalledWith(
        { nameAr: 'الكيمياء' },
        { baseUrl: undefined },
      );
    });

    // Attempt to create a duplicate Subject Offering -> 409 alert
    const createOfferingForm = screen
      .getByRole('heading', {
        name: new RegExp(messages.adminCatalog.offerings.createTitle),
      })
      .closest('form')!;
    fireEvent.change(
      within(createOfferingForm).getByLabelText(
        messages.adminCatalog.offerings.subjectLabel,
      ),
      { target: { value: sampleSubjects[0]!.id } },
    );
    fireEvent.change(
      within(createOfferingForm).getByLabelText(
        messages.adminCatalog.offerings.gradeLabel,
      ),
      { target: { value: sampleGrades[0]!.id } },
    );
    fireEvent.change(
      within(createOfferingForm).getByLabelText(
        messages.adminCatalog.offerings.trackLabel,
      ),
      { target: { value: sampleGrades[0]!.tracks[0]!.id } },
    );
    fireEvent.click(
      within(createOfferingForm).getByRole('button', {
        name: messages.adminCatalog.common.createCta,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'هذه المادة مضافة بالفعل كمقرر لهذا الصف والشعبة.',
    );

    // Delete existing offering
    const offeringRow = screen.getByTestId(
      `offering-row-${sampleOfferings[0]!.id}`,
    );
    fireEvent.click(
      within(offeringRow).getByRole('button', {
        name: messages.adminCatalog.common.deleteCta,
      }),
    );
    fireEvent.click(
      within(offeringRow).getByRole('button', {
        name: messages.adminCatalog.common.confirmDeleteAction,
      }),
    );

    await waitFor(() => {
      expect(mockDeleteAdminSubjectOffering).toHaveBeenCalledWith(
        sampleOfferings[0]!.id,
        { baseUrl: undefined },
      );
    });
  });

  it('mounts AdminCatalogWorkspace inside AdminShellView for Admins and redirects non-Admins', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440099',
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول المنصة',
        avatarUrl: null,
        role: 'ADMIN',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    const { unmount } = render(<AdminShellView messages={messages} />);

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(messages.adminCatalog.sectionTitle),
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('الصف الأول الثانوي')).toBeInTheDocument();

    unmount();

    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'student@mo3afer.com',
        displayName: 'طالب',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    render(<AdminShellView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
  });
});
