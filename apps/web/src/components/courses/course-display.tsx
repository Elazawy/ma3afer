import {
  formatPiastersToEgpString,
  type PublicCourseLecture,
} from '@ma3afer/shared';

export function indexLectureTitles(
  sections: { lectures: Pick<PublicCourseLecture, 'id' | 'title'>[] }[],
) {
  return new Map(
    sections.flatMap((section) =>
      section.lectures.map((lecture) => [lecture.id, lecture.title] as const),
    ),
  );
}

export function EgpPrice({
  piasters,
  unit,
}: {
  piasters: number;
  unit: string;
}) {
  return (
    <>
      <bdi dir="ltr" className="tabular-nums">
        {formatPiastersToEgpString(piasters)}
      </bdi>{' '}
      {unit}
    </>
  );
}
