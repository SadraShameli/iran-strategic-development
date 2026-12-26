'use client';

import { CircleCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { FindingsTable } from '~/components/overview/FindingsTable';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import { type SnapshotCheck } from '~/lib/book/snapshot';
import { type PlacedBook } from '~/lib/i18n/placeText';

export function BookChecks({
    book,
    checks,
}: Readonly<{ book: PlacedBook; checks: readonly SnapshotCheck[] }>) {
    const t = useTranslations('checks');
    return (
        <Card
            className="scroll-mt-20 overflow-clip has-data-[slot=data-table]:gap-0 has-data-[slot=data-table]:pb-0"
            id="checks"
        >
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    {checks.length === 0 ? (
                        <CircleCheckIcon
                            aria-hidden
                            className="size-4 text-success"
                        />
                    ) : (
                        <TriangleAlertIcon
                            aria-hidden
                            className="size-4 text-warning"
                        />
                    )}
                    {t('book.title')}
                </CardTitle>
                <CardDescription>
                    {t(checks.length === 0 ? 'book.clean' : 'book.description')}
                </CardDescription>
            </CardHeader>
            {checks.length === 0 ? null : (
                <CardContent className="px-0">
                    <FindingsTable book={book} findings={checks} />
                </CardContent>
            )}
        </Card>
    );
}
