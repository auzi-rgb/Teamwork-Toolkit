// Assessment content and scoring, taken from the TEAMWORK presentation handouts.
// Status values: 'strong' (no action needed), 'watch' (could be a problem), 'work' (needs attention).

export type Status = 'strong' | 'watch' | 'work';
export interface Dimension { key: string; name: string; items: number[]; meaning: string; advice: string[] }
export interface Test {
  key: string; type: 'likert' | 'ranking'; scope: 'team' | 'individual'; title: string; blurb: string; intro: string;
  scale?: { value: number; label: string }[]; questions: string[]; dimensions: Dimension[]; band: (s: number) => Status; max: number;
  groups: string[][]; letters: string[]; languages?: Record<string, { name: string; how: string }>;
}
// Likert answers map question number -> 1..3; ranking answers map group number -> { letter: 1..5 }.
export type Answers = Record<string, any>;
export interface ScoredDim { key: string; name: string; score: number; max: number; status: Status }
export interface ScoredLang { key: string; name: string; score: number; max: number }
export interface Result { dimensions: ScoredDim[]; languages: ScoredLang[]; primary: string; blindSpot: string }
export interface Focus {
  test: string; testTitle: string; name: string; status: Status; score: number; max: number; meaning: string; advice: string[]; learn: string;
}

const LIKERT = [
  { value: 3, label: 'Usually' },
  { value: 2, label: 'Sometimes' },
  { value: 1, label: 'Rarely' },
];

const dysfunctions: Partial<Test> = {
  key: 'dysfunctions',
  type: 'likert',
  scope: 'team',
  title: 'Five Dysfunctions of a Team',
  blurb: 'Rate how each statement applies to your team as a whole. Answer honestly and without over-thinking.',
  intro: 'Think about your team, not just yourself.',
  scale: LIKERT,
  questions: [
    'Team members are passionate and unguarded in their discussion of issues.',
    "Team members call out one another's deficiencies or unproductive behaviors.",
    'Team members know what their peers are working on and how they contribute to the collective good of the team.',
    'Team members quickly and genuinely apologize to one another when they say or do something inappropriate or possibly damaging to the team.',
    'Team members willingly make sacrifices (such as budget, turf, head count) in their departments or areas of expertise for the good of the team.',
    'Team members openly admit their weaknesses and mistakes.',
    'Team members feel they can disagree in a meeting without fear of being shut down without discussion.',
    'Team members leave meetings confident that their peers are completely committed to the decisions that were agreed on, even if they were in initial disagreement.',
    'Morale is significantly affected by the failure to achieve team goals, even if they did their part.',
    'During team meetings, the most important and difficult issues are put on the table to be resolved.',
    'Team members are concerned about the prospect of letting down their peers.',
    "Team members know about one another's personal lives and are comfortable discussing them.",
    'Team members end discussions with clear and specific resolutions and action plans.',
    'Team members challenge one another about their plans and approaches.',
    'Team members are slow to seek credit for their own contributions, but quick to point out those of others.',
  ],
  dimensions: [
    {
      key: 'trust', name: 'Absence of Trust', items: [4, 6, 12],
      meaning: 'An unwillingness to be vulnerable makes it impossible to build trust.',
      advice: [
        'Learn more about one another: share backgrounds and personal histories.',
        "Be honest about each other's strengths and weaknesses.",
        'Take a personality test as a team and share the results.',
      ],
    },
    {
      key: 'conflict', name: 'Fear of Conflict', items: [1, 7, 10],
      meaning: 'Teams that lack trust are incapable of engaging in healthy debate.',
      advice: [
        'Acknowledge to the team that productive conflict is good.',
        'Assign someone to "mine for conflict" and draw out buried disagreements.',
        'Take a conflict-style test and share the results.',
      ],
    },
    {
      key: 'commitment', name: 'Lack of Commitment', items: [3, 8, 13],
      meaning: 'Without debate, team members rarely buy in and commit to decisions.',
      advice: [
        'Review key decisions at the end of every meeting.',
        'Use clear deadlines to maximize clarity and buy-in.',
        'Resist the lure of false consensus or certainty.',
      ],
    },
    {
      key: 'accountability', name: 'Avoidance of Accountability', items: [2, 11, 14],
      meaning: 'Without commitment, team members hesitate to call out peers on actions that hurt the team.',
      advice: [
        'Encourage positive peer pressure.',
        'Reduce ambiguity by posting agreed goals and standards.',
        'Review progress regularly and reward the team.',
      ],
    },
    {
      key: 'results', name: 'Inattention to Results', items: [5, 9, 15],
      meaning: 'Without accountability, members put individual needs ahead of collective goals.',
      advice: [
        'State the results you want clearly.',
        'Use results-based rewards.',
        'Publicly declare the results the team is working toward.',
      ],
    },
  ],
  // sum of 3 items, range 3-9
  band: (s: number): Status => (s >= 8 ? 'strong' : s >= 6 ? 'watch' : 'work'),
  max: 9,
};

const teamPlayer: Partial<Test> = {
  key: 'teamplayer',
  type: 'likert',
  scope: 'individual',
  title: 'Ideal Team Player',
  blurb: 'Rate how each statement applies to how your teammates would say they see you.',
  intro: 'Choose the rating you think your teammates would give you.',
  scale: LIKERT,
  questions: [
    'I compliment or praise them without hesitation.',
    'I easily admit to my mistakes.',
    'I am willing to take on lower-level work for the good of the team.',
    'I gladly share credit for team accomplishments.',
    'I readily acknowledge my weaknesses.',
    'I offer and accept apologies graciously.',
    'I do more than what is required in my own job.',
    'I have passion for the "mission" of the team.',
    'I feel a sense of personal responsibility for the overall success of the team.',
    'I am willing to contribute to and think about work outside of office hours.',
    'I am willing to take on tedious or challenging tasks whenever necessary.',
    'I look for opportunities to contribute outside of my area of responsibility.',
    'I generally understand what others are feeling during meetings and conversations.',
    'I show empathy to others on the team.',
    'I demonstrate an interest in the lives of my teammates.',
    'I am an attentive listener.',
    'I am aware of how my words and actions impact others on the team.',
    'I adjust my behavior and style to fit the nature of a conversation or relationship.',
  ],
  dimensions: [
    {
      key: 'humble', name: 'Humble', items: [1, 2, 3, 4, 5, 6],
      meaning: 'More concerned with team success than getting credit. Not afraid to acknowledge weaknesses, and will ask for help.',
      advice: [
        'Humility is sensitive and psychologically nuanced: start with an honest conversation with your manager.',
        'Practice sharing credit publicly and admitting a mistake early in the next team meeting.',
        'Ask a teammate which of these statements they would rate you lower on, and listen without defending.',
      ],
    },
    {
      key: 'hungry', name: 'Hungry', items: [7, 8, 9, 10, 11, 12],
      meaning: 'Desire to do whatever is necessary to help the team succeed. Almost never has to be pushed and volunteers for more responsibility.',
      advice: [
        'Hunger is the hardest virtue to change and takes the most accountability: agree on specific commitments with your manager.',
        'Pick one task outside your area of responsibility this month and own it.',
        'Reconnect with the "mission" of the team and identify where you can contribute more.',
      ],
    },
    {
      key: 'smart', name: 'Smart (people smart)', items: [13, 14, 15, 16, 17, 18],
      meaning: 'Understands the nuances of team dynamics and has good judgment and intuition about how words and actions affect others.',
      advice: [
        'Smart behaviors need immediate correction with an explanation of the negative action: ask for direct feedback after meetings.',
        'Practice active listening: restate what you heard before responding.',
        "Learn something about each teammate's life and working style.",
      ],
    },
  ],
  // sum of 6 items, range 6-18
  band: (s: number): Status => (s >= 17 ? 'strong' : s >= 14 ? 'watch' : 'work'),
  max: 18,
};

export const LANGUAGES: Record<string, { name: string; how: string }> = {
  A: { name: 'Words of Affirmation', how: 'Hearing it said: praise, thanks, and recognition, in private and in front of others.' },
  B: { name: 'Acts of Service', how: 'Seeing it done: someone helps with a task or lightens your load.' },
  C: { name: 'Gifts', how: 'Receiving something thoughtful: a small, personal token that shows they thought of you.' },
  D: { name: 'Quality Time', how: 'Undivided attention: a conversation, a walk, or lunch together.' },
  E: { name: 'Physical Touch', how: 'Appropriate workplace contact: a handshake, a high five, a pat on the back.' },
};

const appreciation: Partial<Test> = {
  key: 'appreciation',
  type: 'ranking',
  scope: 'individual',
  title: 'Languages of Appreciation',
  blurb: 'Find out how you most want to be appreciated at work, and where your blind spot is.',
  intro: 'In each group, rank the five statements from 5 (most appreciated) to 1 (least appreciated). Use each number once per group.',
  languages: LANGUAGES,
  groups: [
    ['A coworker says, "You really did a great job. I appreciate it."',
      'A coworker unexpectedly does something in or around the office that you appreciate.',
      'A coworker brings you a surprise treat from the store.',
      'A coworker invites you to go on a leisurely walk just to chat.',
      'A coworker makes a point of giving you a handshake before leaving the office.'],
    ['A coworker tells you how much he or she appreciates you.',
      'A coworker volunteers to do a job for you and encourages you to relax.',
      'A coworker brings you something small they thought you would enjoy.',
      'A coworker invites you to sit down and talk about your day.',
      'You enjoy receiving a "high 5" from a coworker even if just passing from one room to another.'],
    ['During a gathering you hear a coworker tell about one of your recent successes.',
      'A coworker cleans up after you shared a lunch in the breakroom.',
      'A coworker surprises you with an unexpected gift.',
      'A coworker surprises you with a special outing or field trip.',
      'A coworker shakes your hand or pats you on the back while at a public event.'],
    ['A coworker praises you about one of your special qualities or abilities.',
      'A coworker brings you lunch.',
      'A coworker surprises you with a membership to something you have always wanted.',
      'A coworker asks for your input on a project they are working on.',
      'A coworker drives you to an event when you need a ride.'],
    ['A coworker tells you how much their colleagues appreciate you.',
      'A coworker takes the time to fill out a long, complicated application to save you time.',
      'A coworker sends you something special through the mail.',
      'A coworker kidnaps you for lunch and takes you out to eat.',
      'A coworker pays for you to get a back massage.'],
  ],
  letters: ['A', 'B', 'C', 'D', 'E'],
};

export const ASSESSMENTS = { dysfunctions, teamplayer: teamPlayer, appreciation } as unknown as Record<string, Test>;

// ---- validation and scoring ----

export function validate(test: Test, answers: Answers | undefined): string | null {
  if (!answers || typeof answers !== 'object') return 'Answers are missing.';
  if (test.type === 'likert') {
    for (let i = 1; i <= test.questions.length; i++) {
      if (![1, 2, 3].includes(answers[i])) return `Please answer question ${i}.`;
    }
    return null;
  }
  for (let g = 0; g < test.groups.length; g++) {
    const grp = answers[g + 1];
    if (!grp) return `Please rank every statement in group ${g + 1}.`;
    const used = test.letters.map((l) => grp[l]);
    if (used.some((v) => !Number.isInteger(v) || v < 1 || v > 5) || new Set(used).size !== 5) {
      return `Group ${g + 1} must use each number 1 to 5 exactly once.`;
    }
  }
  return null;
}

export function score(test: Test, answers: Answers): Partial<Result> {
  if (test.type === 'likert') {
    return {
      dimensions: test.dimensions.map((d) => {
        const total = d.items.reduce((s, i) => s + answers[i], 0);
        return { key: d.key, name: d.name, score: total, max: test.max, status: test.band(total) };
      }),
    };
  }
  const totals: Record<string, number> = {};
  test.letters.forEach((l) => {
    totals[l] = test.groups.reduce((s, _, g) => s + answers[g + 1][l], 0);
  });
  const ranked = test.letters
    .map((l) => ({ key: l, name: LANGUAGES[l].name, score: totals[l], max: 25 }))
    .sort((a, b) => b.score - a.score);
  return { languages: ranked, primary: ranked[0].key, blindSpot: ranked[ranked.length - 1].key };
}

const STATUS_RANK: Record<Status, number> = { work: 0, watch: 1, strong: 2 };

// Build the "areas to work on" list from a user's latest scored results. `tests` and `languages` default to the
// built-in text; the server passes the versions with the administrator's edits applied.
export function focusAreas(resultsByTest: Record<string, Result>, tests: Record<string, Test> = ASSESSMENTS, languages: typeof LANGUAGES = LANGUAGES): Focus[] {
  const out: Focus[] = [];
  for (const [key, res] of Object.entries(resultsByTest)) {
    const test = tests[key];
    if (test.type === 'likert') {
      for (const d of res.dimensions) {
        if (d.status === 'strong') continue;
        const def = test.dimensions.find((x) => x.key === d.key)!;
        out.push({
          test: key, testTitle: test.title, name: d.name, status: d.status,
          score: d.score, max: d.max, meaning: def.meaning, advice: def.advice,
          learn: key === 'dysfunctions' ? d.key : 'developing',
        });
      }
    } else {
      const low = languages[res.blindSpot];
      out.push({
        test: key, testTitle: test.title, name: `Blind spot: ${low.name}`, status: 'watch',
        score: res.languages[res.languages.length - 1].score, max: 25, learn: 'appreciation',
        meaning: `This is your lowest-scoring language, so it may not come naturally to you. Colleagues whose primary language is ${low.name} want it like this: ${low.how}`,
        advice: [
          'Read up on how colleagues who value this language want to receive appreciation.',
          'Pay attention to what a person asks for, what they do when showing appreciation, and what they complain about when they do not get it.',
          "Don't be afraid to ask a teammate how they like to be appreciated.",
        ],
      });
    }
  }
  return out.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.score / a.max - b.score / b.max);
}


