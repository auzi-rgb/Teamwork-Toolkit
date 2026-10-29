import { describe, expect, it } from 'vitest';
import { ASSESSMENTS, focusAreas, score, validate, type Result } from '@shared/assessments';
import { BOOKS, MODULES } from '@shared/content';

const likert = (n: number, f: (q: number) => number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, f(i + 1)]));
const rank = (o: Record<string, number>) => Object.fromEntries([1, 2, 3, 4, 5].map((g) => [g, o]));

describe('validate', () => {
  it('requires every likert answer to be 1-3', () => {
    const t = ASSESSMENTS.dysfunctions;
    expect(validate(t, likert(15, () => 2))).toBeNull();
    expect(validate(t, { ...likert(15, () => 2), 4: 7 })).toMatch(/question 4/);
    expect(validate(t, undefined)).toMatch(/missing/);
  });

  it('requires each ranking group to use 1-5 exactly once', () => {
    const t = ASSESSMENTS.appreciation;
    expect(validate(t, rank({ A: 5, B: 4, C: 3, D: 2, E: 1 }))).toBeNull();
    expect(validate(t, rank({ A: 5, B: 5, C: 3, D: 2, E: 1 }))).toMatch(/exactly once/);
  });
});

describe('score', () => {
  it('bands the five dysfunctions by sum of three items', () => {
    const r = score(ASSESSMENTS.dysfunctions, likert(15, () => 3)) as Result;
    expect(r.dimensions).toHaveLength(5);
    expect(r.dimensions.every((d) => d.score === 9 && d.status === 'strong')).toBe(true);
    const low = score(ASSESSMENTS.dysfunctions, likert(15, () => 1)) as Result;
    expect(low.dimensions.every((d) => d.status === 'work')).toBe(true);
  });

  it('finds the primary language and the blind spot', () => {
    const r = score(ASSESSMENTS.appreciation, rank({ A: 5, B: 4, C: 3, D: 2, E: 1 })) as Result;
    expect(r.primary).toBe('A');
    expect(r.blindSpot).toBe('E');
    expect(r.languages[0].score).toBe(25);
  });
});

describe('focusAreas', () => {
  it('lists weak areas worst-first and links each to a lesson that exists', () => {
    const results = {
      dysfunctions: score(ASSESSMENTS.dysfunctions, likert(15, (q) => (q === 1 ? 1 : 3))) as Result,
      appreciation: score(ASSESSMENTS.appreciation, rank({ A: 5, B: 4, C: 3, D: 2, E: 1 })) as Result,
    };
    const areas = focusAreas(results);
    expect(areas.length).toBeGreaterThan(0);
    expect(areas[0].status).not.toBe('strong');
    for (const a of areas) expect(MODULES.some((m) => m.id === a.learn)).toBe(true);
  });
});

describe('content', () => {
  it('has 13 lessons and 2 exercises, and the books point at real lessons and assessments', () => {
    expect(MODULES.filter((m) => m.kind !== 'exercise')).toHaveLength(13);
    expect(MODULES.filter((m) => m.kind === 'exercise')).toHaveLength(2);
    for (const b of BOOKS.books) {
      expect(ASSESSMENTS[b.assessment]).toBeDefined();
      for (const id of b.lessons) expect(MODULES.some((m) => m.id === id)).toBe(true);
    }
  });
});
