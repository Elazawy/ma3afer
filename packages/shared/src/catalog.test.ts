import { describe, expect, it } from 'vitest';
import {
  EGYPTIAN_GOVERNORATES,
  academicCatalogResponseSchema,
  egyptianGovernorateSchema,
  getGovernorateNameAr,
  trackSystemSchema,
} from './catalog.js';

describe('Academic catalog & Egyptian governorates contracts', () => {
  it('includes all 27 Egyptian governorates with unique codes and Arabic names', () => {
    expect(EGYPTIAN_GOVERNORATES).toHaveLength(27);
    const codes = new Set(EGYPTIAN_GOVERNORATES.map((g) => g.code));
    expect(codes.size).toBe(27);

    expect(egyptianGovernorateSchema.parse('CAIRO')).toBe('CAIRO');
    expect(getGovernorateNameAr('CAIRO')).toBe('القاهرة');
    expect(getGovernorateNameAr('SOUTH_SINAI')).toBe('جنوب سيناء');
    expect(egyptianGovernorateSchema.safeParse('INVALID_GOV').success).toBe(
      false,
    );
  });

  it('validates TrackSystem and AcademicCatalogResponse payloads', () => {
    expect(trackSystemSchema.parse('GENERAL_SECONDARY')).toBe(
      'GENERAL_SECONDARY',
    );
    expect(trackSystemSchema.parse('BACCALAUREATE')).toBe('BACCALAUREATE');

    const payload = academicCatalogResponseSchema.parse({
      grades: [
        {
          id: '10000000-0000-4000-8000-000000000002',
          slug: 'secondary-2',
          nameAr: 'الصف الثاني الثانوي',
          sortOrder: 2,
          tracks: [
            {
              id: '20000000-0000-4000-8000-000000000007',
              slug: 'baccalaureate-medicine-life-sciences',
              nameAr: 'مسار الطب وعلوم الحياة',
              system: 'BACCALAUREATE',
              sortOrder: 3,
            },
          ],
        },
      ],
    });

    expect(payload.grades).toHaveLength(1);
    expect(payload.grades[0]?.tracks[0]?.system).toBe('BACCALAUREATE');
  });
});
