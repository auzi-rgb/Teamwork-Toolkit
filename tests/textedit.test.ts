import { describe, expect, it } from 'vitest';
import { ASSESSMENTS, score, validate, type Answers } from '@shared/assessments';
import { BOOKS, MODULES } from '@shared/content';
import { applyEdits, checkEdits, editableFields } from '@shared/textedit';

const everything = () => [BOOKS, ...MODULES, ...Object.values(ASSESSMENTS)];
const allEdited = (base: unknown) => Object.fromEntries(editableFields(base).map((f) => [f.path, 'EDITED ' + f.value]));

describe('editableFields', () => {
  it('finds text in every document', () => {
    for (const doc of everything()) expect(editableFields(doc).length).toBeGreaterThan(0);
  });

  it('never offers ids, keys, kinds, image files, numbers or scoring data', () => {
    const banned = /(^|\.)(id|key|kind|tool|relatesTo|part|src|img|cover|lessons|assessment|type|scope|letters|items\.\d+\.img)(\.|$)/;
    for (const doc of everything()) {
      for (const f of editableFields(doc)) {
        // "img.N.alt" is an image description (editable); "img" on its own is a file path and "src" is a file path.
        const p = f.path.replace(/(^|\.)img\.\d+\.alt$/, '$1IMGALT');
        expect(p, f.path).not.toMatch(banned);
      }
    }
  });

  it('does not offer dimension or language names, which are stored inside people\'s results', () => {
    for (const t of Object.values(ASSESSMENTS)) {
      expect(editableFields(t).filter((f) => /(^|\.)name$/.test(f.path))).toEqual([]);
    }
  });

  it('gives readable labels', () => {
    const f = editableFields(MODULES[0]).find((x) => x.path === 'sections.0.h')!;
    expect(f.label).toBe('Section 1 · heading');
  });
});

describe('applyEdits', () => {
  it('changes only the text asked for and leaves the original object alone', () => {
    const m = MODULES[0];
    const before = JSON.stringify(m);
    const out = applyEdits(m, { title: 'A new title', 'sections.0.h': 'A new heading' });
    expect(out.title).toBe('A new title');
    expect(out.sections[0].h).toBe('A new heading');
    expect(out.id).toBe(m.id);
    expect(out.sections.length).toBe(m.sections.length);
    expect(JSON.stringify(m)).toBe(before);
  });

  it('ignores ids, image files, unknown paths and non-text edits', () => {
    const m = MODULES.find((x) => x.sections.some((s) => s.img?.length))!;
    const si = m.sections.findIndex((s) => s.img?.length);
    const out = applyEdits(m, { id: 'hacked', minutes: 'x' as unknown as string, [`sections.${si}.img.0.src`]: '/evil.png', 'sections.999.h': 'nope', 'a.b.c': 'nope' });
    expect(out).toEqual(m);
  });

  it('is safe against prototype tricks', () => {
    const out = applyEdits(MODULES[0], { '__proto__.title': 'x', 'constructor.prototype.title': 'x', 'sections.__proto__.h': 'x' });
    expect(({} as Record<string, unknown>).title).toBeUndefined();
    expect(out).toEqual(MODULES[0]);
  });

  it('keeps an assessment scoring exactly the same after every question and description is rewritten', () => {
    for (const test of Object.values(ASSESSMENTS)) {
      const edited = applyEdits(test, allEdited(test));
      // Only the two Likert tests have a band() function; it must survive the copy, and must be the same function.
      expect(edited.band).toBe(test.band);
      // Ranking tests have groups instead of questions, and no dimensions: compare whatever each test has.
      expect(edited.questions?.length).toBe(test.questions?.length);
      expect(edited.groups?.map((g) => g.length)).toEqual(test.groups?.map((g) => g.length));
      expect(edited.dimensions?.map((d) => d.key)).toEqual(test.dimensions?.map((d) => d.key));
      expect(edited.letters).toEqual(test.letters);
      const answers: Answers = test.type === 'likert'
        ? Object.fromEntries(test.questions.map((_, i) => [i + 1, (i % 3) + 1]))
        : Object.fromEntries(test.groups.map((_, g) => [g + 1, Object.fromEntries(test.letters.map((l, i) => [l, i + 1]))]));
      expect(validate(edited, answers)).toBe(validate(test, answers));
      expect(score(edited, answers)).toEqual(score(test, answers));
    }
  });
});

describe('checkEdits', () => {
  const m = MODULES[0];

  it('keeps real edits and drops ones equal to the original', () => {
    expect(checkEdits(m, { title: 'New', 'sections.0.h': m.sections[0].h })).toEqual({ title: 'New' });
  });

  it('rejects paths that are not editable text', () => {
    expect(() => checkEdits(m, { id: 'x' })).toThrow(/not editable/);
    expect(() => checkEdits(m, { 'sections.0.nope': 'x' })).toThrow(/not editable/);
  });

  it('rejects empty and over-long text', () => {
    expect(() => checkEdits(m, { title: '   ' })).toThrow(/empty/);
    expect(() => checkEdits(m, { title: 'x'.repeat(5001) })).toThrow(/too long/);
  });
});
