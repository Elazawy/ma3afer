import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  TeacherApplication,
  TeachingCatalogResponse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import { TeacherApplyView } from './TeacherApplyView';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeachingCatalog = vi.fn();
const mockFetchMyTeacherApplication = vi.fn();
const mockSaveTeacherApplicationDraft = vi.fn();
const mockSubmitTeacherApplication = vi.fn();
const mockUploadTeacherApplicationNationalId = vi.fn();
const mockRemoveTeacherApplicationNationalId = vi.fn();
const mockReturnTeacherApplicationToDraft = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/teacher-application', () => ({
  fetchTeachingCatalog: (...args: unknown[]) =>
    mockFetchTeachingCatalog(...args),
  fetchMyTeacherApplication: (...args: unknown[]) =>
    mockFetchMyTeacherApplication(...args),
  saveTeacherApplicationDraft: (...args: unknown[]) =>
    mockSaveTeacherApplicationDraft(...args),
  submitTeacherApplication: (...args: unknown[]) =>
    mockSubmitTeacherApplication(...args),
  uploadTeacherApplicationNationalId: (...args: unknown[]) =>
    mockUploadTeacherApplicationNationalId(...args),
  removeTeacherApplicationNationalId: (...args: unknown[]) =>
    mockRemoveTeacherApplicationNationalId(...args),
  returnTeacherApplicationToDraft: (...args: unknown[]) =>
    mockReturnTeacherApplicationToDraft(...args),
  getMyNationalIdDownloadUrl: (baseUrl?: string) =>
    `${baseUrl ?? 'http://localhost:3000'}/teacher/application/national-id`,
}));

const PHYSICS_ID = '30000000-0000-4000-8000-000000000001';
const CHEMISTRY_ID = '30000000-0000-4000-8000-000000000002';
const GRADE_2_ID = '10000000-0000-4000-8000-000000000002';
const GRADE_3_ID = '10000000-0000-4000-8000-000000000003';
const APP_ID = '550e8400-e29b-41d4-a716-446655440077';

const sampleTeachingCatalog: TeachingCatalogResponse = {
  grades: [
    {
      id: GRADE_2_ID,
      slug: 'secondary-2',
      nameAr: 'الصف الثاني الثانوي',
      sortOrder: 2,
      subjects: [
        {
          id: CHEMISTRY_ID,
          slug: 'chemistry',
          nameAr: 'الكيمياء',
          sortOrder: 2,
        },
      ],
    },
    {
      id: GRADE_3_ID,
      slug: 'secondary-3',
      nameAr: 'الصف الثالث الثانوي',
      sortOrder: 3,
      subjects: [
        {
          id: PHYSICS_ID,
          slug: 'physics',
          nameAr: 'الفيزياء',
          sortOrder: 1,
        },
      ],
    },
  ],
};

function makeDraftApplication(
  overrides: Partial<TeacherApplication> = {},
): TeacherApplication {
  return {
    id: APP_ID,
    status: 'DRAFT',
    phone: '+201012345678',
    yearsOfExperience: 5,
    sampleVideoUrl: 'https://www.youtube.com/watch?v=draft-demo',
    nationalIdDocument: null,
    requestedSelections: [
      {
        subjectId: PHYSICS_ID,
        gradeId: GRADE_3_ID,
        subject: {
          id: PHYSICS_ID,
          slug: 'physics',
          nameAr: 'الفيزياء',
          sortOrder: 1,
        },
        grade: {
          id: GRADE_3_ID,
          slug: 'secondary-3',
          nameAr: 'الصف الثالث الثانوي',
          sortOrder: 3,
        },
        isCatalogValid: true,
      },
    ],
    submittedAt: null,
    phoneVerified: false,
    phoneVerifiedAt: null,
    reviewedAt: null,
    rejectionReason: null,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
    ...overrides,
  };
}

describe('TeacherApplyView returning applicant flow', () => {
  const messages = getMessages('ar');

  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    vi.stubGlobal('fetch', async () => Response.json([]));
    vi.clearAllMocks();
    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440010',
        email: 'teacher@mo3afer.com',
        displayName: 'أستاذ محمود حسن',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });
    mockFetchTeachingCatalog.mockResolvedValue({
      ok: true,
      data: sampleTeachingCatalog,
    });
  });

  it('follows a returning applicant from a saved draft through updating fields, uploading private National ID, submitting, and rendering persisted SUBMITTED status', async () => {
    const initialDraft = makeDraftApplication();
    const updatedDraft = makeDraftApplication({
      yearsOfExperience: 8,
      requestedSelections: [
        ...initialDraft.requestedSelections,
        {
          subjectId: CHEMISTRY_ID,
          gradeId: GRADE_2_ID,
          subject: {
            id: CHEMISTRY_ID,
            slug: 'chemistry',
            nameAr: 'الكيمياء',
            sortOrder: 2,
          },
          grade: {
            id: GRADE_2_ID,
            slug: 'secondary-2',
            nameAr: 'الصف الثاني الثانوي',
            sortOrder: 2,
          },
          isCatalogValid: true,
        },
      ],
    });
    const draftWithDoc = makeDraftApplication({
      ...updatedDraft,
      nationalIdDocument: {
        fileName: 'national-id.png',
        mimeType: 'image/png',
        sizeBytes: 2048,
        uploadedAt: '2026-12-12T11:00:00.000Z',
      },
    });
    const submittedApp = makeDraftApplication({
      ...draftWithDoc,
      status: 'SUBMITTED',
      submittedAt: '2026-12-12T12:00:00.000Z',
    });

    mockFetchMyTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: { application: initialDraft },
    });
    mockSaveTeacherApplicationDraft.mockResolvedValue({
      ok: true,
      data: updatedDraft,
    });
    mockUploadTeacherApplicationNationalId.mockResolvedValueOnce({
      ok: true,
      data: draftWithDoc,
    });
    mockSubmitTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: submittedApp,
    });

    render(<TeacherApplyView messages={messages} />);

    // Hydrates returning applicant's saved draft fields and selections
    const phoneInput = (await screen.findByLabelText(
      messages.teacherApply.form.phoneLabel,
    )) as HTMLInputElement;
    expect(phoneInput.value).toBe('+201012345678');

    const expInput = screen.getByLabelText(
      messages.teacherApply.form.yearsOfExperienceLabel,
    ) as HTMLInputElement;
    expect(expInput.value).toBe('5');

    const videoInput = screen.getByLabelText(
      messages.teacherApply.form.sampleVideoUrlLabel,
    ) as HTMLInputElement;
    expect(videoInput.value).toBe('https://www.youtube.com/watch?v=draft-demo');

    const grade3Group = screen.getByTestId(`teaching-grade-${GRADE_3_ID}`);
    const physicsButton = within(grade3Group).getByRole('button', {
      name: /الفيزياء/,
    });
    expect(physicsButton).toHaveAttribute('aria-pressed', 'true');

    // Trying to submit before uploading National ID shows missing requirement and does not call submit endpoint
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.submitCta,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.teacherApply.errors.incompleteBeforeSubmit,
    );
    expect(mockSubmitTeacherApplication).not.toHaveBeenCalled();

    // Update years of experience and select Chemistry for 2nd Secondary, then save draft
    fireEvent.change(expInput, { target: { value: '8' } });
    const grade2Group = screen.getByTestId(`teaching-grade-${GRADE_2_ID}`);
    fireEvent.click(
      within(grade2Group).getByRole('button', { name: /الكيمياء/ }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.saveDraftCta,
      }),
    );

    await waitFor(() => {
      expect(mockSaveTeacherApplicationDraft).toHaveBeenCalledWith(
        {
          phone: '+201012345678',
          yearsOfExperience: 8,
          sampleVideoUrl: 'https://www.youtube.com/watch?v=draft-demo',
          requestedSelections: [
            { subjectId: PHYSICS_ID, gradeId: GRADE_3_ID },
            { subjectId: CHEMISTRY_ID, gradeId: GRADE_2_ID },
          ],
        },
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(messages.teacherApply.notices.draftSaved),
    ).toBeInTheDocument();

    // Upload private National ID document after making an unsaved edit to ensure form inputs are preserved
    fireEvent.change(phoneInput, { target: { value: '+201099998888' } });
    const fileInput = screen.getByLabelText(
      messages.teacherApply.form.uploadDocumentLabel,
    );
    const pngFile = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
      'national-id.png',
      {
        type: 'image/png',
      },
    );
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await waitFor(() => {
      expect(mockUploadTeacherApplicationNationalId).toHaveBeenCalledWith(
        pngFile,
        { baseUrl: undefined },
      );
    });
    expect(await screen.findByText('national-id.png')).toBeInTheDocument();
    expect(phoneInput.value).toBe('+201099998888');
    expect(
      screen.getByRole('link', {
        name: messages.teacherApply.form.viewDocumentCta,
      }),
    ).toHaveAttribute(
      'href',
      'http://localhost:3000/teacher/application/national-id',
    );

    // Submit application -> saves any edits and transitions to persisted SUBMITTED read-only summary
    const finalSavedApp = makeDraftApplication({
      ...draftWithDoc,
      phone: '+201099998888',
    });
    mockSaveTeacherApplicationDraft.mockResolvedValueOnce({
      ok: true,
      data: finalSavedApp,
    });
    mockSubmitTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: {
        ...submittedApp,
        phone: '+201099998888',
      },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.submitCta,
      }),
    );

    await waitFor(() => {
      expect(mockSaveTeacherApplicationDraft).toHaveBeenLastCalledWith(
        {
          phone: '+201099998888',
          yearsOfExperience: 8,
          sampleVideoUrl: 'https://www.youtube.com/watch?v=draft-demo',
          requestedSelections: [
            { subjectId: PHYSICS_ID, gradeId: GRADE_3_ID },
            { subjectId: CHEMISTRY_ID, gradeId: GRADE_2_ID },
          ],
        },
        { baseUrl: undefined },
      );
      expect(mockSubmitTeacherApplication).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(messages.teacherApply.submittedView.heading),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherApply.statuses.SUBMITTED),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: messages.teacherApply.form.submitCta,
      }),
    ).not.toBeInTheDocument();
  });

  it('surfaces stale catalog selections and allows inline removal, and removes National ID via inline confirmation', async () => {
    const staleDraft = makeDraftApplication({
      nationalIdDocument: {
        fileName: 'id-card.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 4096,
        uploadedAt: '2026-12-12T10:30:00.000Z',
      },
      requestedSelections: [
        {
          subjectId: '30000000-0000-4000-8000-000000000099',
          gradeId: GRADE_3_ID,
          subject: {
            id: '30000000-0000-4000-8000-000000000099',
            slug: 'archived-subject',
            nameAr: 'مادة محذوفة',
            sortOrder: 9,
          },
          grade: {
            id: GRADE_3_ID,
            slug: 'secondary-3',
            nameAr: 'الصف الثالث الثانوي',
            sortOrder: 3,
          },
          isCatalogValid: false,
        },
      ],
    });

    mockFetchMyTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: { application: staleDraft },
    });
    mockRemoveTeacherApplicationNationalId.mockResolvedValueOnce({
      ok: true,
      data: makeDraftApplication({
        nationalIdDocument: null,
        requestedSelections: [],
      }),
    });

    render(<TeacherApplyView messages={messages} />);

    expect(
      await screen.findByText(messages.teacherApply.form.staleSelectionsTitle),
    ).toBeInTheDocument();

    // Remove stale selection inline
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(messages.teacherApply.form.removeStaleSelectionCta),
      }),
    );
    expect(
      screen.queryByText(messages.teacherApply.form.staleSelectionsTitle),
    ).not.toBeInTheDocument();

    // Inline confirmation strip for deleting National ID (no modal)
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.deleteDocumentCta,
      }),
    );
    expect(
      screen.getByText(messages.teacherApply.form.confirmDeleteDocumentLabel),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.confirmDeleteDocumentAction,
      }),
    );

    await waitFor(() => {
      expect(mockRemoveTeacherApplicationNationalId).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('id-card.pdf')).not.toBeInTheDocument();
  });

  it('renders the read-only SUBMITTED summary immediately when a returning applicant reloads after submission', async () => {
    mockFetchMyTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: {
        application: makeDraftApplication({
          status: 'SUBMITTED',
          submittedAt: '2026-12-12T12:00:00.000Z',
          nationalIdDocument: {
            fileName: 'persisted-id.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 3072,
            uploadedAt: '2026-12-12T11:45:00.000Z',
          },
        }),
      },
    });

    render(<TeacherApplyView messages={messages} />);

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(messages.teacherApply.submittedView.heading),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherApply.statuses.SUBMITTED),
    ).toBeInTheDocument();
    expect(screen.getByText('persisted-id.pdf')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: messages.teacherApply.form.saveDraftCta,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: messages.teacherApply.form.submitCta,
      }),
    ).not.toBeInTheDocument();
  });

  it('redirects non-Teacher users back to their canonical home route', async () => {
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

    render(<TeacherApplyView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
  });

  it('redirects approved Teachers from /teacher/apply to /teacher', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440010',
        email: 'approved@mo3afer.com',
        displayName: 'أستاذ معتمد',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'APPROVED',
      },
    });

    render(<TeacherApplyView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher');
    });
  });

  it('displays rejection reason for a REJECTED application, allows returning to DRAFT, revising, and resubmitting', async () => {
    const rejectionReason = 'يرجى رفع صورة أوضح لبطاقة الرقم القومي.';
    const rejectedApp = makeDraftApplication({
      status: 'REJECTED',
      submittedAt: '2026-12-12T10:00:00.000Z',
      reviewedAt: '2026-12-12T11:00:00.000Z',
      rejectionReason,
      nationalIdDocument: {
        fileName: 'blurry-id.png',
        mimeType: 'image/png',
        sizeBytes: 2048,
        uploadedAt: '2026-12-12T09:50:00.000Z',
      },
    });
    const reopenedDraft = makeDraftApplication({
      ...rejectedApp,
      status: 'DRAFT',
      submittedAt: null,
      rejectionReason,
    });
    const revisedSubmitted = makeDraftApplication({
      ...reopenedDraft,
      status: 'SUBMITTED',
      yearsOfExperience: 9,
      submittedAt: '2026-12-12T12:00:00.000Z',
      reviewedAt: null,
      rejectionReason: null,
    });

    mockFetchMyTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: { application: rejectedApp },
    });
    mockReturnTeacherApplicationToDraft.mockResolvedValueOnce({
      ok: true,
      data: reopenedDraft,
    });
    mockSaveTeacherApplicationDraft.mockResolvedValueOnce({
      ok: true,
      data: { ...reopenedDraft, yearsOfExperience: 9 },
    });
    mockSubmitTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: revisedSubmitted,
    });

    render(<TeacherApplyView messages={messages} />);

    expect(await screen.findByText(rejectionReason)).toBeInTheDocument();
    const returnButton = screen.getByRole('button', {
      name: messages.teacherApply.submittedView.returnToDraftCta,
    });
    fireEvent.click(returnButton);

    await waitFor(() => {
      expect(mockReturnTeacherApplicationToDraft).toHaveBeenCalledTimes(1);
    });

    // Draft form unlocks with preserved fields and rejection feedback banner
    const expInput = (await screen.findByLabelText(
      messages.teacherApply.form.yearsOfExperienceLabel,
    )) as HTMLInputElement;
    expect(expInput.value).toBe('5');
    expect(screen.getByText(rejectionReason)).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherApply.notices.returnedToDraft),
    ).toBeInTheDocument();

    fireEvent.change(expInput, { target: { value: '9' } });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherApply.form.submitCta,
      }),
    );

    await waitFor(() => {
      expect(mockSubmitTeacherApplication).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(messages.teacherApply.statuses.SUBMITTED),
    ).toBeInTheDocument();
  });
});
