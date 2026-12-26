import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PdfReader } from '~/server/book/PdfReader';
import { TypstTool } from '~/server/book/TypstTool';

const typst = new TypstTool();
const hasTypst = (await typst.find()) !== null;

const SOURCE = `#set page(width: 100mm, height: 140mm, numbering: "۱")
= Part
== Chapter
=== One
#pagebreak()
#v(30mm)
=== Two
`;

const root = await mkdtemp(path.join(tmpdir(), 'pdf-reader-'));

beforeAll(async () => {
    await writeFile(path.join(root, 'doc.typ'), SOURCE);
    if (hasTypst) {
        await typst.compile({
            fontPaths: [],
            input: path.join(root, 'doc.typ'),
            output: path.join(root, 'doc.pdf'),
            root,
        });
    }
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe.skipIf(!hasTypst)('PdfReader', () => {
    it('reads the page count, the page labels and the flattened bookmarks', async () => {
        const facts = await new PdfReader().read(path.join(root, 'doc.pdf'));

        expect(facts.pageCount).toBe(2);
        expect(facts.pageLabels).toEqual(['۱', '۲']);
        expect(
            facts.bookmarks.map(({ level, page, title }) => ({
                level,
                page,
                title,
            })),
        ).toEqual([
            { level: 1, page: 1, title: 'Part' },
            { level: 2, page: 1, title: 'Chapter' },
            { level: 3, page: 1, title: 'One' },
            { level: 3, page: 2, title: 'Two' },
        ]);
    });

    it('measures each bookmark from the top of its page, in points', async () => {
        const { bookmarks } = await new PdfReader().read(
            path.join(root, 'doc.pdf'),
        );
        const [part, , one, two] = bookmarks;

        expect(part?.top).toBeGreaterThan(0);
        expect(one?.top).toBeGreaterThan(part?.top ?? 0);
        expect(two?.top).toBeGreaterThan(80);
        expect(two?.top).toBeLessThan(140 * 2.835);
    });

    it('fails clearly for a file that is not a PDF', async () => {
        await writeFile(path.join(root, 'broken.pdf'), 'not a pdf');

        await expect(
            new PdfReader().read(path.join(root, 'broken.pdf')),
        ).rejects.toThrow();
    });
});
