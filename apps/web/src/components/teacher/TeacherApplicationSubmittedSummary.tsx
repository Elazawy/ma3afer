'use client';

import Link from 'next/link';
import type { TeacherApplication } from '@ma3afer/shared';
import { CheckCircle2, ExternalLink, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';

interface TeacherApplicationSubmittedSummaryProps {
  messages: AppMessages;
  application: TeacherApplication;
  downloadUrl: string;
  onReturnToDraft?: () => void;
  returningToDraft?: boolean;
}

export function TeacherApplicationSubmittedSummary({
  messages,
  application,
  downloadUrl,
  onReturnToDraft,
  returningToDraft = false,
}: TeacherApplicationSubmittedSummaryProps): React.JSX.Element {
  const copy = messages.teacherApply;
  const summaryCopy = copy.submittedView;
  const formattedSubmittedAt = application.submittedAt
    ? formatLocalizedTimestamp(application.submittedAt)
    : null;
  const formattedReviewedAt = application.reviewedAt
    ? formatLocalizedTimestamp(application.reviewedAt)
    : null;

  return (
    <section className="space-y-6 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6">
      <div className="border-b-2 border-[var(--color-border)] pb-4">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            {'// '}
            {summaryCopy.heading}
          </span>
        </h2>
        <p className="mt-2 max-w-[65ch] font-body text-sm font-bold leading-relaxed">
          {application.status === 'APPROVED'
            ? summaryCopy.approvedNotice
            : application.status === 'REJECTED'
              ? summaryCopy.rejectedNotice
              : summaryCopy.description}
        </p>
      </div>

      {application.status === 'REJECTED' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
          {application.rejectionReason ? (
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold">
                {summaryCopy.rejectedReasonLabel}
              </p>
              <p className="font-body text-sm font-bold leading-relaxed">
                {application.rejectionReason}
              </p>
            </div>
          ) : null}
          {formattedReviewedAt ? (
            <p className="font-body text-xs font-bold">
              {summaryCopy.reviewedAtLabel}:{' '}
              <bdi dir="ltr" className="tabular-telemetry font-mono font-bold">
                {formattedReviewedAt}
              </bdi>
            </p>
          ) : null}
          {onReturnToDraft ? (
            <Button
              type="button"
              variant="inverted"
              disabled={returningToDraft}
              onClick={onReturnToDraft}
            >
              <RotateCcw
                className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
              <span>
                {returningToDraft
                  ? summaryCopy.returningToDraftLabel
                  : summaryCopy.returnToDraftCta}
              </span>
            </Button>
          ) : null}
        </div>
      ) : null}

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {formattedSubmittedAt ? (
          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4">
            <dt className="text-xs font-extrabold">
              {summaryCopy.submittedAtLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-telemetry">
              <bdi dir="ltr">{formattedSubmittedAt}</bdi>
            </dd>
          </div>
        ) : null}

        {application.phone ? (
          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4">
            <dt className="text-xs font-extrabold">{summaryCopy.phoneLabel}</dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-telemetry">
              <bdi dir="ltr">{application.phone}</bdi>
            </dd>
          </div>
        ) : null}

        {application.yearsOfExperience !== null ? (
          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4">
            <dt className="text-xs font-extrabold">
              {summaryCopy.yearsOfExperienceLabel}
            </dt>
            <dd className="mt-1 font-body text-sm font-bold">
              <span className="tabular-telemetry">
                {application.yearsOfExperience}
              </span>{' '}
              {summaryCopy.yearsUnit}
            </dd>
          </div>
        ) : null}

        {application.sampleVideoUrl ? (
          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4">
            <dt className="text-xs font-extrabold">
              {summaryCopy.sampleVideoLabel}
            </dt>
            <dd className="mt-2">
              <a
                href={application.sampleVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                )}
              >
                <span>{summaryCopy.openVideoCta}</span>
                <ExternalLink
                  className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                  aria-hidden="true"
                />
              </a>
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="space-y-2 border-2 border-[var(--color-border)] p-4">
        <h3 className="text-sm font-extrabold">
          {summaryCopy.selectionsLabel}
        </h3>
        <div className="flex flex-wrap gap-2">
          {application.requestedSelections.map((selection) => (
            <Badge
              key={`${selection.gradeId}:${selection.subjectId}`}
              variant="flare"
            >
              {selection.subject.nameAr} — {selection.grade.nameAr}
            </Badge>
          ))}
        </div>
      </div>

      {application.nationalIdDocument ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4">
          <div>
            <p className="text-xs font-extrabold">
              {summaryCopy.nationalIdLabel}
            </p>
            <p className="mt-1 font-mono text-sm font-bold">
              <bdi dir="ltr">{application.nationalIdDocument.fileName}</bdi>
            </p>
          </div>
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <span>{summaryCopy.viewPrivateDocumentCta}</span>
            <ExternalLink
              className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
              aria-hidden="true"
            />
          </a>
        </div>
      ) : null}

      <div className="border-t-2 border-[var(--color-border)] pt-4">
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'default' }),
          )}
        >
          {copy.backHomeCta}
        </Link>
      </div>
    </section>
  );
}
