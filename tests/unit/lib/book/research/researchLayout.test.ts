import { describe, expect, it } from 'vitest';

import {
    anchorLine,
    chunkOfLine,
    GroupKind,
    headingNamed,
    layoutResearchDocument,
    sectionAt,
} from '~/lib/book/research/researchLayout';

const BODY = [
    '# **فنلاند**',
    '',
    'متن *نخست*',
    'ادامه متن',
    '',
    '- بند یک',
    '- بند دو',
    '  - بند تو در تو',
    '',
    '1. یکم',
    '2. دوم',
    '',
    '> نقل یک',
    '>',
    '> نقل دو',
    '',
    '| ستون | مقدار |',
    '|---|---:|',
    '| الف | ۱ |',
    String.raw`| ب \| ج | ۲ |`,
    '',
    '---',
    '',
    '```',
    'کد',
    '',
    'ادامه کد',
    '```',
    '',
    '## بخش دوم',
    '',
    'متن پایانی',
    '',
].join('\n');

const FIRST_LINE = 9;

describe('layoutResearchDocument', () => {
    it('groups blocks into headings, paragraphs, lists, quotes, tables, breaks and code with file lines', () => {
        const layout = layoutResearchDocument(BODY, FIRST_LINE);

        expect(layout.chunks.flatMap((chunk) => chunk.groups)).toEqual([
            {
                direction: 'rtl',
                endLine: 9,
                heading: 0,
                kind: GroupKind.Heading,
                level: 1,
                line: 9,
                source: '**فنلاند**',
            },
            {
                direction: 'rtl',
                endLine: 12,
                kind: GroupKind.Paragraph,
                line: 11,
                source: 'متن *نخست*\nادامه متن',
            },
            {
                direction: 'rtl',
                endLine: 16,
                items: [
                    {
                        depth: 0,
                        endLine: 14,
                        line: 14,
                        number: null,
                        source: 'بند یک',
                    },
                    {
                        depth: 0,
                        endLine: 15,
                        line: 15,
                        number: null,
                        source: 'بند دو',
                    },
                    {
                        depth: 1,
                        endLine: 16,
                        line: 16,
                        number: null,
                        source: 'بند تو در تو',
                    },
                ],
                kind: GroupKind.List,
                line: 14,
                ordered: false,
            },
            {
                direction: 'rtl',
                endLine: 19,
                items: [
                    {
                        depth: 0,
                        endLine: 18,
                        line: 18,
                        number: 1,
                        source: 'یکم',
                    },
                    {
                        depth: 0,
                        endLine: 19,
                        line: 19,
                        number: 2,
                        source: 'دوم',
                    },
                ],
                kind: GroupKind.List,
                line: 18,
                ordered: true,
            },
            {
                direction: 'rtl',
                endLine: 23,
                kind: GroupKind.Quote,
                line: 21,
                paragraphs: [
                    { endLine: 22, line: 21, source: 'نقل یک' },
                    { endLine: 23, line: 23, source: 'نقل دو' },
                ],
            },
            {
                alignments: [null, 'right'],
                direction: 'rtl',
                endLine: 28,
                header: ['ستون', 'مقدار'],
                kind: GroupKind.Table,
                line: 25,
                rows: [
                    { cells: ['الف', '۱'], line: 27 },
                    { cells: ['ب | ج', '۲'], line: 28 },
                ],
            },
            {
                direction: 'rtl',
                endLine: 30,
                kind: GroupKind.Break,
                line: 30,
            },
            {
                direction: 'rtl',
                endLine: 36,
                kind: GroupKind.Code,
                line: 32,
                source: 'کد\n\nادامه کد',
            },
            {
                direction: 'rtl',
                endLine: 38,
                heading: 1,
                kind: GroupKind.Heading,
                level: 2,
                line: 38,
                source: 'بخش دوم',
            },
            {
                direction: 'rtl',
                endLine: 40,
                kind: GroupKind.Paragraph,
                line: 40,
                source: 'متن پایانی',
            },
        ]);
        expect(layout.headings).toEqual([
            { chunk: 0, level: 1, line: 9, text: 'فنلاند' },
            { chunk: 0, level: 2, line: 38, text: 'بخش دوم' },
        ]);
    });

    it('splits a long document into chunks at headings', () => {
        const sections = Array.from(
            { length: 30 },
            (_, index) => `## بخش ${String(index)}\n\n${'واژه '.repeat(100)}`,
        ).join('\n\n');

        const layout = layoutResearchDocument(sections, 1, 2000);

        expect(layout.chunks.length).toBeGreaterThan(5);
        for (const chunk of layout.chunks) {
            expect(chunk.groups[0]?.kind).toBe(GroupKind.Heading);
        }
        expect(layout.chunks.map((chunk) => chunk.index)).toEqual(
            layout.chunks.map((_, index) => index),
        );
        expect(layout.headings.map((heading) => heading.chunk)).toEqual(
            layout.headings.map((heading) => chunkOfLine(layout, heading.line)),
        );
    });

    it('keeps a table, list or quote whole even past the chunk size', () => {
        const table = [
            '| الف | ب |',
            '|---|---|',
            ...Array.from({ length: 200 }, () => '| متن بلند جدول | مقدار |'),
        ].join('\n');

        const layout = layoutResearchDocument(
            `متن\n\n${table}\n\nپایان\n`,
            1,
            500,
        );

        const tables = layout.chunks
            .flatMap((chunk) => chunk.groups)
            .filter((group) => group.kind === GroupKind.Table);
        expect(tables).toHaveLength(1);
        expect(
            tables[0]?.kind === GroupKind.Table && tables[0].rows,
        ).toHaveLength(200);
    });

    it('finds where to scroll for a line, the section around it and a heading by name', () => {
        const layout = layoutResearchDocument(BODY, FIRST_LINE);

        expect(anchorLine(layout, 12)).toBe(11);
        expect(anchorLine(layout, 15)).toBe(15);
        expect(anchorLine(layout, 22)).toBe(21);
        expect(anchorLine(layout, 28)).toBe(28);
        expect(anchorLine(layout, 13)).toBe(14);
        expect(anchorLine(layout, 1)).toBe(9);
        expect(anchorLine(layout, 999)).toBe(40);
        expect(sectionAt(layout, 40)?.text).toBe('بخش دوم');
        expect(sectionAt(layout, 20)?.text).toBe('فنلاند');
        expect(sectionAt(layout, 5)).toBeNull();
        expect(headingNamed(layout, 'بخش دوم')?.line).toBe(38);
        expect(headingNamed(layout, 'نیست')).toBeNull();
    });

    it('lays out an empty document as nothing', () => {
        expect(layoutResearchDocument('', 9)).toEqual({
            chunks: [],
            headings: [],
        });
        expect(anchorLine(layoutResearchDocument('', 9), 9)).toBeNull();
    });
});

function groupsOf(...lines: string[]) {
    return layoutResearchDocument(lines.join('\n'), 1).chunks.flatMap(
        (chunk) => chunk.groups,
    );
}

describe('layoutResearchDocument with the marks of the import', () => {
    it('keeps the number of a list item after an interruption', () => {
        const numbers = groupsOf('1. الف', '', 'توضیح', '', '2. ب', '3. پ')
            .flatMap((group) =>
                group.kind === GroupKind.List ? group.items : [],
            )
            .map((item) => item.number);

        expect(numbers).toEqual([1, 2, 3]);
    });

    it('reads a lone sign, a lone number and a plus line as text', () => {
        const sources = groupsOf(
            'خاک',
            '',
            '+',
            '',
            '+ آب',
            '',
            '0.',
            '',
            '- بند',
        ).map((group) =>
            group.kind === GroupKind.Paragraph ? group.source : group.kind,
        );

        expect(sources).toEqual(['خاک', '+', '+ آب', '0.', GroupKind.List]);
    });

    it('leaves empty headings out and draws headings of dashes as a line', () => {
        const layout = layoutResearchDocument(
            [
                '# باغ',
                '',
                '##',
                '',
                '## —-------',
                '',
                '## ⊕',
                '',
                '## ═══════',
                '',
                '## خاک',
                '',
                'متن',
            ].join('\n'),
            1,
        );
        const groups = layout.chunks.flatMap((chunk) => chunk.groups);

        expect(groups.map((group) => [group.line, group.kind])).toEqual([
            [1, GroupKind.Heading],
            [5, GroupKind.Break],
            [7, GroupKind.Heading],
            [9, GroupKind.Break],
            [11, GroupKind.Heading],
            [13, GroupKind.Paragraph],
        ]);
        expect(layout.headings.map((heading) => heading.text)).toEqual([
            'باغ',
            'خاک',
        ]);
        expect(
            groups
                .filter((group) => group.kind === GroupKind.Heading)
                .map((group) => group.heading),
        ).toEqual([0, null, 1]);
        expect(anchorLine(layout, 3)).toBe(5);
    });

    it('gives headings without the marks of the text format', () => {
        const layout = layoutResearchDocument(
            [
                'گل = لاله\\',
                'برگ = سبز\\',
                '---',
                '',
                String.raw`## گلدان \> باغچه`,
            ].join('\n'),
            1,
        );

        expect(layout.headings.map((heading) => heading.text)).toEqual([
            'گل = لاله برگ = سبز',
            'گلدان > باغچه',
        ]);
        expect(headingNamed(layout, String.raw`گلدان \> باغچه`)?.line).toBe(5);
    });

    it('leaves out paragraphs that hold nothing to read', () => {
        expect(
            groupsOf('یک', '', '&nbsp;', '', '\\', '', 'دو').map(
                (group) => group.line,
            ),
        ).toEqual([1, 7]);
    });

    it('reads a table with escaped bars', () => {
        expect(
            groupsOf(
                'یک',
                '',
                String.raw`\| کد \| مقدار \|` + '\\',
                String.raw`\|---\|---\|` + '\\',
                String.raw`\| ROSE \| 0 \|`,
            )[1],
        ).toEqual({
            alignments: [null, null],
            direction: 'rtl',
            endLine: 5,
            header: ['کد', 'مقدار'],
            kind: GroupKind.Table,
            line: 3,
            rows: [{ cells: ['ROSE', '0'], line: 5 }],
        });
    });

    it('keeps the text of a heading in a quote, whatever empty lines stand around it', () => {
        for (const lines of [
            ['> ## باغ'],
            ['> ## باغ', '>'],
            ['>', '> ## باغ'],
            ['>', '>', '>   ## باغ ##', '>', '>'],
        ]) {
            expect(groupsOf(...lines)).toMatchObject([
                { kind: GroupKind.Heading, level: 2, source: 'باغ' },
            ]);
        }
    });

    it('starts a quote at its first text and leaves out one without text', () => {
        const layout = layoutResearchDocument(
            ['>', '> باغ', '', 'خاک', '', '>', '>', '', 'آب'].join('\n'),
            1,
        );

        expect(
            layout.chunks
                .flatMap(({ groups }) => groups)
                .map(({ kind, line }) => [kind, line]),
        ).toEqual([
            [GroupKind.Quote, 2],
            [GroupKind.Paragraph, 4],
            [GroupKind.Paragraph, 9],
        ]);
        expect(anchorLine(layout, 1)).toBe(2);
        expect(anchorLine(layout, 6)).toBe(9);
    });

    it('reads a list that is set in with tabs like one with spaces', () => {
        expect(
            groupsOf('- باغ', '\t- خاک', '', '\t1. آب').flatMap((group) =>
                group.kind === GroupKind.List
                    ? group.items.map(({ depth, number, source }) => [
                          depth,
                          number,
                          source,
                      ])
                    : [],
            ),
        ).toEqual([
            [0, null, 'باغ'],
            [2, null, 'خاک'],
            [2, 1, 'آب'],
        ]);
    });

    it('keeps every line of code, also when its end is missing', () => {
        const sources = [
            ['```', 'باغ', '```'],
            ['````', 'باغ', '```'],
            ['```', 'باغ', '~~~'],
            ['```', 'باغ'],
        ].map((lines) =>
            groupsOf(...lines).map((group) =>
                group.kind === GroupKind.Code ? group.source : group.kind,
            ),
        );

        expect(sources).toEqual([['باغ'], ['باغ\n```'], ['باغ\n~~~'], ['باغ']]);
    });

    it('shows a bar in a cell without its backslash, also inside code', () => {
        expect(
            groupsOf('| گل | `a\\|b` |', '|---|---|', String.raw`| x \| y |`),
        ).toMatchObject([
            { header: ['گل', '`a|b`'], rows: [{ cells: ['x | y'] }] },
        ]);
    });

    it('gives each block its own direction and signs that of the block before', () => {
        expect(
            groupsOf(
                '= 4',
                '',
                'Only the garden plan.',
                '',
                '+',
                '',
                'گل سرخ پشت پرچین garden bench',
                '',
                '= 3',
            ).map((group) => group.direction),
        ).toEqual(['ltr', 'ltr', 'ltr', 'rtl', 'rtl']);
    });
});
