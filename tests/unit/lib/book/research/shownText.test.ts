import { describe, expect, it } from 'vitest';

import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { shownLines, snippetOf } from '~/lib/book/research/shownText';
import { matchRanges } from '~/lib/book/search/snippets';

function found(body: string, expression: RegExp): string[] {
    return shown(body)
        .filter(({ text }) => matchRanges(expression, text).length > 0)
        .map(({ text }) =>
            snippetOf(text, matchRanges(expression, text))
                .map(({ match, text: part }) => (match ? `«${part}»` : part))
                .join(''),
        );
}

function shown(body: string) {
    return layoutResearchDocument(body, 1)
        .chunks.flatMap(({ groups }) => groups)
        .flatMap(shownLines);
}

describe('snippetOf', () => {
    it('drops the marks of headings, lists, bold and line breaks', () => {
        expect(found('## **باغ:** خاک', /خاک/gu)).toEqual(['باغ: «خاک»']);
        expect(found('RC: GARDEN\\', /GARDEN/gu)).toEqual(['RC: «GARDEN»']);
        expect(found(String.raw`- **باغ مشترک\**`, /مشترک/gu)).toEqual([
            'باغ «مشترک»',
        ]);
    });

    it('keeps the match when the marks touch it', () => {
        expect(found(String.raw`**باغ** و *خاک.\*`, /باغ|خاک/gu)).toEqual([
            '«باغ» و «خاک».',
        ]);
    });

    it('sets the cells of a table row apart without bars', () => {
        const row = '| ROSE | **GARDEN** |  | v1.1 |';
        expect(
            found(`| a | b | c | d |\n| - | - | - | - |\n${row}`, /GARDEN/gu),
        ).toEqual(['ROSE · «GARDEN» · v1.1']);
    });

    it('shows the label of a link and never finds its address', () => {
        const line = '[*راهنما*](https://example.com/garden) تازه';

        expect(found(line, /راهنما/gu)).toEqual(['«راهنما» تازه']);
        expect(found(line, /garden/gu)).toEqual([]);
        expect(found('<https://example.com/garden>', /garden/gu)).toEqual([
            'https://example.com/«garden»',
        ]);
    });

    it('keeps a plus sign that belongs to the text', () => {
        expect(found('+ GARDEN', /GARDEN/gu)).toEqual(['+ «GARDEN»']);
    });
});

describe('shownLines', () => {
    it('knows the line of the file, also inside a paragraph', () => {
        const body = [
            '**یک',
            'دو\\',
            'سه**\\',
            '[چهار\\',
            '](https://example.com/a)پنج',
            '',
            '```',
            'شش',
            'هفت',
            '```',
            '',
            '![گل](a.png)',
        ].join('\n');

        expect(
            shown(body).map(({ anchor, line, text }) => [anchor, line, text]),
        ).toEqual([
            [1, 1, 'یک\nدو'],
            [1, 3, 'سه'],
            [1, 4, 'چهار'],
            [1, 5, 'پنج'],
            [7, 8, 'شش'],
            [7, 9, 'هفت'],
            [12, 12, 'گل'],
        ]);
    });
});
