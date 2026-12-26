type Position = Readonly<
    Record<'end' | 'start', { column: number; line: number }>
>;

interface RuleContext {
    report: (problem: { loc: Position; messageId: string }) => void;
    sourceCode: {
        getAllComments: () => readonly {
            loc?: null | Position;
            value: string;
        }[];
    };
}

const ALLOWED_COMMENT =
    /^(?:\/ <reference |\s*(?:@ts-expect-error|eslint-(?:disable|enable)|prettier-ignore|stylelint-(?:disable|enable))\b|\*\s*@(?:type|satisfies|typedef|import)\b)/u;

const noComments = {
    create(context: RuleContext) {
        return {
            Program() {
                for (const comment of context.sourceCode.getAllComments()) {
                    const { loc } = comment;
                    if (loc && !ALLOWED_COMMENT.test(comment.value)) {
                        context.report({ loc, messageId: 'comment' });
                    }
                }
            },
        };
    },
    meta: {
        messages: {
            comment:
                'No comments: name things so the code explains itself. Only type helpers and linter or formatter directives may stay.',
        },
        schema: [],
        type: 'suggestion',
    },
};

const plugin = {
    meta: { name: 'local' },
    rules: { 'no-comments': noComments },
};

export default plugin;
