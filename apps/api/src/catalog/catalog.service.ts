import { Injectable } from '@nestjs/common';
import type { AcademicCatalogResponse } from '@ma3afer/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the ordered Egyptian General Secondary & Baccalaureate Grades with their Tracks.
   */
  async getAcademicCatalog(): Promise<AcademicCatalogResponse> {
    const grades = await this.prisma.grade.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        gradeTracks: {
          orderBy: { sortOrder: 'asc' },
          include: { track: true },
        },
      },
    });

    return {
      grades: grades.map((grade) => ({
        id: grade.id,
        slug: grade.slug,
        nameAr: grade.nameAr,
        sortOrder: grade.sortOrder,
        tracks: grade.gradeTracks.map((gt) => ({
          id: gt.track.id,
          slug: gt.track.slug,
          nameAr: gt.track.nameAr,
          system: gt.track.system,
          sortOrder: gt.sortOrder,
        })),
      })),
    };
  }
}
