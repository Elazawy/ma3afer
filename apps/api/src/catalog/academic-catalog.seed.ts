import type { PrismaClient, TrackSystem } from '../generated/prisma/client';

export interface SeedGradeDefinition {
  readonly id: string;
  readonly slug: string;
  readonly nameAr: string;
  readonly sortOrder: number;
}

export interface SeedTrackDefinition {
  readonly id: string;
  readonly slug: string;
  readonly nameAr: string;
  readonly system: TrackSystem;
  readonly sortOrder: number;
}

export interface SeedGradeTrackDefinition {
  readonly gradeId: string;
  readonly trackId: string;
  readonly sortOrder: number;
}

export const GRADE_IDS = {
  SECONDARY_1: '10000000-0000-4000-8000-000000000001',
  SECONDARY_2: '10000000-0000-4000-8000-000000000002',
  SECONDARY_3: '10000000-0000-4000-8000-000000000003',
} as const;

export const TRACK_IDS = {
  GENERAL: '20000000-0000-4000-8000-000000000001',
  SCIENTIFIC: '20000000-0000-4000-8000-000000000002',
  SCIENTIFIC_SCIENCES: '20000000-0000-4000-8000-000000000003',
  SCIENTIFIC_MATH: '20000000-0000-4000-8000-000000000004',
  LITERARY: '20000000-0000-4000-8000-000000000005',
  BACCALAUREATE_FOUNDATION: '20000000-0000-4000-8000-000000000006',
  BACCALAUREATE_MEDICINE_LIFE_SCIENCES: '20000000-0000-4000-8000-000000000007',
  BACCALAUREATE_ENGINEERING_CS: '20000000-0000-4000-8000-000000000008',
  BACCALAUREATE_BUSINESS: '20000000-0000-4000-8000-000000000009',
  BACCALAUREATE_ARTS_HUMANITIES: '20000000-0000-4000-8000-000000000010',
} as const;

export const SEED_GRADES: readonly SeedGradeDefinition[] = [
  {
    id: GRADE_IDS.SECONDARY_1,
    slug: 'secondary-1',
    nameAr: 'الصف الأول الثانوي',
    sortOrder: 1,
  },
  {
    id: GRADE_IDS.SECONDARY_2,
    slug: 'secondary-2',
    nameAr: 'الصف الثاني الثانوي',
    sortOrder: 2,
  },
  {
    id: GRADE_IDS.SECONDARY_3,
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
];

export const SEED_TRACKS: readonly SeedTrackDefinition[] = [
  {
    id: TRACK_IDS.GENERAL,
    slug: 'general',
    nameAr: 'عام',
    system: 'GENERAL_SECONDARY',
    sortOrder: 1,
  },
  {
    id: TRACK_IDS.SCIENTIFIC,
    slug: 'scientific',
    nameAr: 'علمي',
    system: 'GENERAL_SECONDARY',
    sortOrder: 2,
  },
  {
    id: TRACK_IDS.SCIENTIFIC_SCIENCES,
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 3,
  },
  {
    id: TRACK_IDS.SCIENTIFIC_MATH,
    slug: 'scientific-math',
    nameAr: 'علمي رياضة',
    system: 'GENERAL_SECONDARY',
    sortOrder: 4,
  },
  {
    id: TRACK_IDS.LITERARY,
    slug: 'literary',
    nameAr: 'أدبي',
    system: 'GENERAL_SECONDARY',
    sortOrder: 5,
  },
  {
    id: TRACK_IDS.BACCALAUREATE_FOUNDATION,
    slug: 'baccalaureate-foundation',
    nameAr: 'البكالوريا المصرية (السنة التمهيدية)',
    system: 'BACCALAUREATE',
    sortOrder: 6,
  },
  {
    id: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
    slug: 'baccalaureate-medicine-life-sciences',
    nameAr: 'مسار الطب وعلوم الحياة',
    system: 'BACCALAUREATE',
    sortOrder: 7,
  },
  {
    id: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
    slug: 'baccalaureate-engineering-cs',
    nameAr: 'مسار الهندسة وعلوم الحاسب',
    system: 'BACCALAUREATE',
    sortOrder: 8,
  },
  {
    id: TRACK_IDS.BACCALAUREATE_BUSINESS,
    slug: 'baccalaureate-business',
    nameAr: 'مسار الأعمال',
    system: 'BACCALAUREATE',
    sortOrder: 9,
  },
  {
    id: TRACK_IDS.BACCALAUREATE_ARTS_HUMANITIES,
    slug: 'baccalaureate-arts-humanities',
    nameAr: 'مسار الآداب والفنون',
    system: 'BACCALAUREATE',
    sortOrder: 10,
  },
];

export const SEED_GRADE_TRACKS: readonly SeedGradeTrackDefinition[] = [
  // 1st Secondary
  {
    gradeId: GRADE_IDS.SECONDARY_1,
    trackId: TRACK_IDS.GENERAL,
    sortOrder: 1,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_1,
    trackId: TRACK_IDS.BACCALAUREATE_FOUNDATION,
    sortOrder: 2,
  },

  // 2nd Secondary (Traditional + 4 Baccalaureate tracks)
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.SCIENTIFIC,
    sortOrder: 1,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.LITERARY,
    sortOrder: 2,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
    sortOrder: 3,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
    sortOrder: 4,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.BACCALAUREATE_BUSINESS,
    sortOrder: 5,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_2,
    trackId: TRACK_IDS.BACCALAUREATE_ARTS_HUMANITIES,
    sortOrder: 6,
  },

  // 3rd Secondary (Traditional + 4 Baccalaureate tracks)
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
    sortOrder: 1,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.SCIENTIFIC_MATH,
    sortOrder: 2,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.LITERARY,
    sortOrder: 3,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
    sortOrder: 4,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
    sortOrder: 5,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.BACCALAUREATE_BUSINESS,
    sortOrder: 6,
  },
  {
    gradeId: GRADE_IDS.SECONDARY_3,
    trackId: TRACK_IDS.BACCALAUREATE_ARTS_HUMANITIES,
    sortOrder: 7,
  },
];

/**
 * Idempotently seeds the canonical Egyptian General Secondary & Baccalaureate
 * Grades, Tracks, and GradeTrack mappings.
 */
export async function seedAcademicCatalog(prisma: PrismaClient): Promise<void> {
  for (const grade of SEED_GRADES) {
    await prisma.grade.upsert({
      where: { id: grade.id },
      update: {
        slug: grade.slug,
        nameAr: grade.nameAr,
        sortOrder: grade.sortOrder,
      },
      create: {
        id: grade.id,
        slug: grade.slug,
        nameAr: grade.nameAr,
        sortOrder: grade.sortOrder,
      },
    });
  }

  for (const track of SEED_TRACKS) {
    await prisma.track.upsert({
      where: { id: track.id },
      update: {
        slug: track.slug,
        nameAr: track.nameAr,
        system: track.system,
        sortOrder: track.sortOrder,
      },
      create: {
        id: track.id,
        slug: track.slug,
        nameAr: track.nameAr,
        system: track.system,
        sortOrder: track.sortOrder,
      },
    });
  }

  for (const mapping of SEED_GRADE_TRACKS) {
    await prisma.gradeTrack.upsert({
      where: {
        gradeId_trackId: {
          gradeId: mapping.gradeId,
          trackId: mapping.trackId,
        },
      },
      update: {
        sortOrder: mapping.sortOrder,
      },
      create: {
        gradeId: mapping.gradeId,
        trackId: mapping.trackId,
        sortOrder: mapping.sortOrder,
      },
    });
  }
}
