// Learning modules, condensed from the TEAMWORK guide (Part 1-4 and Appendix).
// Section shape: { h: heading, p: [paragraphs], list: [bullets], items: [{t, d}] }

export interface Item { t: string; d: string; img?: string; alt?: string }
export interface Section { h: string; p?: string[]; list?: string[]; items?: Item[]; img?: { src: string; alt: string }[] }
export interface Module {
  id: string; part: string; title: string; minutes: number; summary: string; sections: Section[];
  kind?: 'exercise'; tool?: string; relatesTo?: string;
}
export interface Book {
  part: string; title: string; author: string; subtitle: string; cover: string; summary: string; lessons: string[]; assessment: string;
}

export const MODULES: Module[] = [
  {
    id: 'intro', part: 'Start here', title: 'Overview: how the three books connect', minutes: 4,
    summary: 'What the three books give you, how they fit together, and how to use the assessments afterward.',
    sections: [
      { h: 'The big idea', p: [
        'To understand teamwork, start with the individual, then look at the team. This guide combines three books: The Ideal Team Player, The 5 Languages of Appreciation in the Workplace, and The Five Dysfunctions of a Team.',
        'Knowing how you fit in a team (your strengths as Humble, Hungry and Smart), how you best receive appreciation, and how to show appreciation to others are the first steps to a successful team. Knowing the personal attributes of the individual team players is the first half. The second half is understanding the attributes of the team as a whole, which has strengths and weaknesses of its own.'] },
      { h: 'How to use the material', p: [
        'First, review all of the material in this guide so that you understand it. You do not need to read every book: being familiar with the overview of each idea is enough.',
        'Once you understand the material, use the assessments with your team to find where individuals and the team need to be built up, then use the lessons and exercises to build them into a team. Come back to the lessons and the books whenever you need to go deeper.'],
        list: ['The assessments and exercises unlock after you have finished every lesson.', 'Then your team takes the assessments, and you choose which lessons and exercises to go over with them.'] },
      { h: 'The three parts', items: [
        { t: 'Part 1: Attributes of an Ideal Team Player', d: 'Humble, Hungry and Smart. Used for hiring, assessing and developing people.' },
        { t: 'Part 2: Attributes of Appreciation', d: 'Knowing how you and your people most want to be appreciated.' },
        { t: 'Part 3: Attributes of a Team', d: 'The five dysfunctions, and how to overcome them one by one.' }] },
      { h: 'Common questions', items: [
        { t: 'Who should use this?', d: 'Anyone who works as part of a team. Managers and above should consider reading the books for a fuller understanding.' },
        { t: 'What if my team already functions well?', d: "If you don't know why it works, you can't reproduce it or fix it if it breaks." },
        { t: "What if my team doesn't really work as a team (for example sales)?", d: 'There is no silver bullet. You may only use pieces of this guide. The tone of an organization is set by its managers, so this still helps you explain the ideas without requiring every employee to read each book.' }] },
    ],
  },
  {
    id: 'idealplayer', part: 'Part 1: Ideal Team Player', title: 'Humble, Hungry and Smart', minutes: 6, tool: 'teamplayer',
    summary: 'The three virtues, and what it looks like when someone is missing one or two.',
    sections: [
      { h: 'The model', img: [{ src: '/img/humility-hunger-smarts-vinn-diagram.png', alt: 'Venn diagram: Humble, Hungry and Smart overlap to make the ideal team player' }], p: ['With enough time, patience and attention from a good manager almost anyone can learn to be a team player, but some people add value immediately with much less coaching. They share three virtues.'],
        items: [
          { t: 'Humble', d: 'More concerned with the success of the team than with getting credit. Honest about their skills and weaknesses, never boastful, and willing to ask for help.' },
          { t: 'Hungry', d: 'Wants to work hard and do whatever the team needs. Self-motivated, almost never has to be pushed, volunteers to fill gaps and looks around corners for new ways to contribute.' },
          { t: 'Smart', d: 'Not about intelligence: it means being wise with people. Understands team dynamics and how their words and actions affect others.' }] },
      { h: 'Bottom line up front', list: [
        'An organization that values these virtues keeps and attracts team players, and makes people who do not want to grow into team players uncomfortable.',
        'The unhappiest people in an organization are the ones who do not fit the culture and are allowed to stay.',
        'Someone who finishes their own tasks on time at the expense of others hurts the organization.',
        'Humble, Hungry and Smart are not permanent traits. They are an ongoing conversation about how the virtues are grown.'] },
      { h: 'When a virtue is missing', p: ['A person with all three is an ideal team player. Missing even one in a significant way creates challenges.'],
        items: [
          { img: '/img/the-ideal-team-the-pawn.jpg', alt: 'The Pawn: just humble', t: 'The Pawn (one virtue or none strong)', d: 'Pleasant and unassuming, but has little drive and does not build effective relationships. Gets left out and has little impact. Survives a long time on teams that value harmony over performance.' },
          { img: '/img/the-ideal-team-player-bulldozer.jpg', alt: 'The Bulldozer: just hungry', t: 'The Bulldozer (Hungry only)', d: 'Determined to get things done for their own interests, with no concern for how it affects others. A quick destroyer of teams, and can thrive where only production is rewarded.' },
          { img: '/img/the-ideal-team-player-the-charmer.jpg', alt: 'The Charmer: just smart', t: 'The Charmer (Smart only)', d: 'Entertaining and likeable for a while but has little interest in the long-term well-being of the team. Contributions are often negligible.' },
          { img: '/img/the-ideal-team-player-mess-maker.jpg', alt: 'The Accidental Mess Maker: humble and hungry', t: 'The Accidental Mess Maker (Humble + Hungry, not Smart)', d: 'Sincerely wants to serve, but their words and actions land badly. Colleagues tire of cleaning up the interpersonal problems. No bad intentions, and usually takes corrective feedback in good humor.' },
          { img: '/img/the-ideal-team-player-lovable-slaker.jpg', alt: 'The Lovable Slacker: humble and smart', t: 'The Lovable Slacker (Humble + Smart, not Hungry)', d: 'Great with colleagues but does only what is asked and has limited passion. Needs significant motivation and oversight, a bigger drag than the mess maker.' },
          { img: '/img/the-ideal-team-player-skillful-politician.jpg', alt: 'The Skillful Politician: hungry and smart', t: 'The Skillful Politician (Hungry + Smart, not Humble)', d: 'Works hard only when it benefits them, and is clever at appearing humble, so leaders find them hard to spot. By the time you see it there may be a trail of damage.' }] },
    ],
  },
  {
    id: 'hiring', part: 'Part 1: Ideal Team Player', title: 'Hiring team players', minutes: 5, tool: 'teamplayer',
    summary: 'How to change your interviews to find Humble, Hungry and Smart people.',
    sections: [
      { h: 'Improve the interview process', list: [
        'Use the Ideal Team Player interview questions below.',
        'Debrief each interview as a team.',
        'Be able to define your culture, and ask whether the candidate fits it.',
        'Ask what others would say about them.',
        'Ask candidates to do some real work.',
        'Ask whether their strengths fit the position.',
        'Make interviews non-traditional.'] },
      { h: 'Interview questions: Humble', items: [
        { t: 'Describe your current team. What do you like and dislike?', d: 'Does the candidate value a team effort? Encourage specific interactions with colleagues.' },
        { t: 'What are the most important accomplishments of your career?', d: 'Listen for "we" more than "I". If they say "I" a lot, probe whether they worked alone or with others.' },
        { t: 'What was your most embarrassing moment or biggest failure? How did you handle it?', d: 'Humble people are not afraid to tell unflattering stories. Look for specifics and real ownership, what they learned, and what they changed.' },
        { t: 'What is your greatest weakness?', d: 'Look for answers that are real and a little painful. Weaknesses disguised as strengths ("I take on too much") suggest fear of acknowledging real shortcomings.' },
        { t: 'How do you handle apologies, giving or accepting?', d: 'Humble people are not afraid to say sorry and accept apologies with grace, and usually have specific stories.' },
        { t: 'Tell me about someone who is better than you in an area that matters to you.', d: 'Look for genuine appreciation of others with more skill. Ego-driven people are often uncomfortable here.' }] },
      { h: 'Interview questions: Hungry', items: [
        { t: 'What is the hardest you have ever worked on something in your life?', d: 'Look for specific examples of real but joyful sacrifice, with no complaining.' },
        { t: 'What do you like to do when you are not working?', d: 'A long list of time-consuming hobbies can be a red flag that the job is a means to do other things. Do not look for someone with no life outside work.' },
        { t: 'What was your work ethic like as a teenager, and how has it changed?', d: 'Look for real examples of difficulty, sacrifice and hardship in school, sports or jobs.' },
        { t: 'What kinds of hours do you generally work?', d: 'Hard-working people usually are not strictly nine-to-five unless their situation demands it.' }] },
      { h: 'Interview questions: Smart', items: [
        { t: 'Have you ever worked with a difficult colleague or boss? How did you handle it?', d: 'You learn whether they understand the dynamic and take responsibility for their part.' },
        { t: 'How would you describe your personality?', d: 'Does their answer match what you are observing?' },
        { t: 'What do you do that others in your personal life might find annoying?', d: 'Everyone annoys someone. Look for self-awareness.' },
        { t: 'What kind of people annoy you the most, and how do you deal with them?', d: 'Look for self-awareness and self-management.' },
        { t: 'Would your former colleagues describe you as an empathetic person?', d: 'Ask for specifics and examples.' }] },
    ],
  },
  {
    id: 'developing', part: 'Part 1: Ideal Team Player', title: 'Assessing and developing your people', minutes: 7, tool: 'teamplayer',
    summary: 'Evaluate current employees, run the self-assessment conversation, and develop each virtue.',
    sections: [
      { h: 'Three possible outcomes of an evaluation', list: [
        'Confirm that the employee is an ideal team player.',
        'Help the employee improve and become one.',
        'Decide to move the employee out, or consider a change in their position.'],
        p: ['Once you have identified the source of the struggle, ask the employee to put in the work to improve. If they are unwilling or unable to grow, consider a change of role or termination. Being blunt but professional saves time and emotion.'] },
      { h: 'Ask yourself about each employee', items: [
        { t: 'Humble', d: 'Do they compliment others without hesitation? Easily admit mistakes? Take on lower-level work? Share credit? Acknowledge weaknesses? Give and receive apologies graciously?' },
        { t: 'Hungry', d: 'Do they do more than is required? Have passion for the mission? Feel personal responsibility for the team? Think about work outside office hours? Take on tedious or challenging tasks? Look for ways to contribute outside their area?' },
        { t: 'Smart', d: 'Do they sense what teammates are feeling? Show empathy? Take an interest in teammates\' lives? Listen attentively? Understand how their words and actions land? Adjust their style to the situation?' }] },
      { h: 'Use the self-assessment', list: [
        'The most effective way to assess employees is often to ask them to evaluate themselves. Have each person take the Ideal Team Player self-assessment in this app.',
        'Go over the results with them. Ask the same questions you asked yourself about them, so they can give context you may not have seen, and speak up if they have been unwilling or unable to.'] },
      { h: 'Developing humility', list: [
        'The most sensitive virtue, so the process is often the most psychologically nuanced.',
        'A lack of humility is often related to insecurity.',
        'Personality profiles such as Myers-Briggs or DISC can help predict who might struggle.',
        'Have the employee list desired behaviors for their area of development and track their own actions over time.'] },
      { h: 'Developing hunger', list: [
        'The least nuanced virtue, and the hardest to change.',
        'Some people prefer detachment and routine. Pouring into them may not yield much return.',
        'Connect the person to the importance of the work (the "why").',
        'Set clear behavioral expectations and hold them accountable.'] },
      { h: 'Developing smarts', list: [
        'Make clear that a deficiency here is not about intention. These employees do not want to create problems.',
        'It needs the most immediate corrections, with an explanation of why what they did was not "smart".',
        'Constantly catch people showing the virtues and publicly hold them up as examples.'] },
      { h: 'What to expect', p: ['When the manager steps up the challenge, the employee either improves and breaks through, or decides to leave. A third outcome is that they stay without changing, in which case they may have to be asked to go.'] },
    ],
  },
  {
    id: 'embedding', part: 'Part 1: Ideal Team Player', title: 'Embedding the model in your culture', minutes: 5,
    summary: 'Your two teams, four leadership models, and the actions to take.',
    sections: [
      { h: 'Teams', p: ['Teams usually follow the organizational chart, are no more than 5 to 7 people with one leader, and collaborate on related tasks toward a shared objective. Every leader is part of two teams: the one they lead, and the team of peer leaders.'] },
      { h: 'Four ways leaders see their role', img: [{ src: '/img/first-team.jpg', alt: 'Four models of how a leader relates to the first team and the team they lead' }], items: [
        { t: 'Model A: Healthy', d: 'You represent your team, prioritize the larger group, and accept responsibility for leading with your peers. You subordinate your own group\'s interests to the larger group.' },
        { t: 'Model B: My group comes first', d: 'You represent your team over the larger group. Easy to fall into when you sympathize with the people you work with daily.' },
        { t: 'Model C: Let me know if you need anything', d: 'You spend your energy on issues of the larger system and effectively abandon your people. The reverse of Model B.' },
        { t: 'Model D: I have to do everything', d: 'Self-interest above both teams. Expect artificial harmony, siloed information and political maneuvering.' }] },
      { h: 'Culture', p: ['Creating a culture of humility, hunger and smarts requires you to constantly recognize people showing those virtues and show meaningful appreciation, sometimes publicly. When you see a violation, privately let the person know why the behavior is out of line.'] },
      { h: 'Steps to take action', list: [
        'Stop hiring people who are not team players.',
        'Have everyone involved in hiring use the interview guides.',
        'Find out how many non-team players are still working here. Get them to change or move them out.',
        'Great cultures are appropriately intolerant of certain behaviors. Be quick and tactful in addressing a lack of humility, hunger or people smarts.',
        'Encourage everyone to take the Ideal Team Player self-assessment.',
        'Use training and team building to reinforce the strengths and weaknesses.'] },
    ],
  },
  {
    id: 'appreciation', part: 'Part 2: Appreciation', title: 'The five languages of appreciation', minutes: 6, tool: 'appreciation',
    summary: 'Why one-size-fits-all recognition fails, and how each language looks at work.',
    sections: [
      { h: 'Why it matters', img: [{ src: '/img/importance-of-appreciation.jpg', alt: 'Why appreciation matters at work' }], p: [
        'People give and receive appreciation in different ways. Appreciation that is not meaningful to the receiver does not land, because you and your coworker are speaking different languages. People do not leave jobs, they leave bad supervisors.',
        'Feeling appreciated is one of the biggest contributors to job satisfaction, in many cases more than salary. Appreciated employees cost less to retain (advertising, recruiting, selection, training) and higher job satisfaction leads to higher customer satisfaction.'] },
      { h: 'The five languages', img: [{ src: '/img/the-5-languages-of-appreciation-in-the-workplace-grapgic.png', alt: 'The five languages of appreciation in the workplace' }], items: [
        { t: 'Words of affirmation', d: 'Spoken or written: a handwritten note calling out specific actions, or praise at a team meeting.' },
        { t: 'Quality time', d: 'Stopping by a desk to ask how things are going, inviting someone to lunch, or asking for their professional opinion. It need not be long.' },
        { t: 'Acts of service', d: 'Words are nothing to these people; actions are everything. Offer to take something off their plate or work alongside them on a demanding project.' },
        { t: 'Tangible gifts', d: 'The closer to the person\'s preferences the better, and it need not be extravagant. A favorite coffee, or tickets to a favorite band.' },
        { t: 'Physical touch', d: 'In the authors\' assessments it was never anyone\'s primary workplace language, but some identify with it: a high five or a pat on the shoulder.' }] },
      { h: 'Meaningless appreciation', p: ['The most common mistake is showing appreciation the way you most want to receive it. This can embarrass people and cause stress or anxiety instead of making them feel valued, and it creates artificial harmony when a leader knows no other way to say thank you.'] },
      { h: 'Learning to show meaningful appreciation', list: [
        'Step one: learn your own primary language (take the assessment in this app).',
        'Step two: know the other languages well enough to recognize them when someone shows them to you.',
        'Pay attention to three things: what the person asks for, what they do when showing appreciation to others, and what they complain about when they do not get it.'] },
      { h: 'Other key concepts', list: [
        'Your lowest-scoring language is often a blind spot you will not notice unless you look for it.',
        'A primary language can shift over time.',
        'Expressing appreciation is for every level, not only supervisors.',
        'Do not be afraid to ask someone how they want to be appreciated, or to tell your supervisor how you want to receive it.'] },
    ],
  },
  {
    id: 'fivedysfunctions', part: 'Part 3: The Team', title: 'The five dysfunctions: overview', minutes: 5, tool: 'dysfunctions',
    summary: 'How the five dysfunctions build on one another and how to diagnose them.',
    sections: [
      { h: 'The model', img: [{ src: '/img/overcoming-the-5-team-dysfunctions_5-elements.png', alt: 'Pyramid: Trust, Conflict, Commitment, Accountability, Results' }, { src: '/img/5b-vs-dysfunctions.jpg', alt: 'The Five Behaviors model compared with the Five Dysfunctions model' }], p: ['The five dysfunctions can be mistaken for five separate problems you can fix in isolation. The first key to success is realizing they are linked and must be addressed together. The second is understanding how each one flows into the next, so you can stop a dysfunction before it starts.'],
        items: [
          { t: '1. Absence of trust', d: 'An unwillingness to be vulnerable. Members who are not open about mistakes and weaknesses make a foundation of trust impossible.' },
          { t: '2. Fear of conflict', d: 'Teams without trust cannot have unfiltered, passionate debate. They resort to veiled discussions and guarded comments.' },
          { t: '3. Lack of commitment', d: 'Without airing opinions, members rarely buy in, though they may feign agreement to keep false harmony.' },
          { t: '4. Avoidance of accountability', d: 'Without a clear plan of action, even driven people hesitate to call peers on counterproductive behavior.' },
          { t: '5. Inattention to results', d: 'Without accountability, people put individual needs (ego, career, recognition) or their division above the collective goals.' }] },
      { h: 'Diagnose your team', img: [{ src: '/img/diagnoing-team-dysfunction.png', alt: 'Diagnosing team dysfunction' }], p: ['Ask yourself these questions. The finest organizations work constantly to keep the answers "yes".'],
        list: [
          'Do team members openly and readily disclose their opinions?',
          'Are team meetings purposeful and do they contribute to the team\'s results?',
          'Does the team come to decisions quickly and avoid getting bogged down by consensus?',
          'Do team members confront one another about their shortcomings?',
          'Do team members know how their actions affect the team\'s results?'] },
      { h: 'Deciding to change', list: [
        'No team is perfect. The first step is admitting that one or more dysfunctions exists on your team, usually trust.',
        'The second step is realizing the dysfunctions are linked and must be worked on from the ground up. Without trust you cannot fix a lack of accountability.',
        'Then take the Five Dysfunctions assessment as a team and target the lowest areas first.'] },
      { h: 'A collection of individuals', p: ['Imagine a basketball coach at half-time who calls each player to his office one-on-one without letting anyone know what the others were told. That is not a team, it is a collection of individuals. If you treat your team as a collection of individuals, that is how it will function.'] },
    ],
  },
  {
    id: 'trust', part: 'Part 3: The Team', title: 'Dysfunction 1: Trust', minutes: 4, tool: 'dysfunctions',
    summary: 'Build vulnerability-based trust.',
    sections: [
      { h: 'What it is', p: ['Trust is at the heart of a functioning team. It requires members to be vulnerable (weaknesses, skill deficiencies, mistakes, requests for help) and confident that it will not be used against them. It cannot be achieved overnight: it takes shared experiences, repeated follow-through and understanding each other.'] },
      { h: 'Members of a trusting team', list: [
        'Admit weaknesses and mistakes, and ask for help.', 'Accept questions and input about their areas of responsibility.', 'Give one another the benefit of the doubt before reaching a negative conclusion.',
        'Take risks offering feedback and assistance.', 'Tap into one another\'s skills and experiences.', 'Focus on important issues, not politics.', 'Offer and accept apologies without hesitation.', 'Look forward to meetings and working as a group.'] },
      { h: 'Tools', items: [
        { t: 'Personal Histories exercise', d: 'Go around the table in a meeting and have each person answer a short list of questions about themselves. Low risk.' },
        { t: 'Team Effectiveness exercise', d: 'Each person names the single most important contribution of each peer, and the one area each peer must improve or eliminate.' },
        { t: 'Personality and behavioral profiles', d: 'Share results of a profile such as Myers-Briggs (MBTI). Among the most effective and lasting trust builders.' },
        { t: '360-degree feedback', d: 'Peers give one another specific judgments and constructive criticism.' }] },
      { h: 'The role of the leader', p: ['Demonstrate vulnerability first. You must risk losing face so others will take the same risk, and you must not punish vulnerability. It has to be genuine and cannot be staged.'] },
    ],
  },
  {
    id: 'conflict', part: 'Part 3: The Team', title: 'Dysfunction 2: Conflict', minutes: 4, tool: 'dysfunctions',
    summary: 'Make healthy debate normal.',
    sections: [
      { h: 'What it is', p: ['Productive conflict has one purpose: the best possible solution in the shortest time. Teams that do it resolve issues more completely and leave with no residual hard feelings. While some members believe conflict is unnecessary, it will not happen.'] },
      { h: 'What you see without it', list: ['Ineffective meetings', 'Controversial topics ignored', 'Opinions not expressed or heard', 'Time wasted on posturing and interpersonal risk management', 'Back-channel politics and personal attacks'] },
      { h: 'Tools', items: [
        { t: 'Mining', d: 'Someone takes the role of "miner of conflict": extracting buried disagreements and shedding light on them. Assign it for a given meeting.' },
        { t: 'Real-time permission', d: 'When people in a debate become uncomfortable, interrupt to remind them that what they are doing is necessary.' },
        { t: 'Thomas-Kilmann Conflict Mode Instrument (TKI)', d: 'Helps members understand their natural inclinations around conflict so they can choose strategically.' }] },
      { h: 'What you gain', list: ['Personal and organizational learning', 'More creativity through constructive challenge', 'Diverse views considered transparently', 'Better decisions from more invested people'] },
      { h: 'The role of the leader', p: ['Show restraint when people engage in conflict and let resolution occur naturally, however messy. Model appropriate conflict behavior. Avoiding necessary conflict, which many executives do, lets this dysfunction thrive.'] },
    ],
  },
  {
    id: 'commitment', part: 'Part 3: The Team', title: 'Dysfunction 3: Commitment', minutes: 4, tool: 'dysfunctions',
    summary: 'Clarity and buy-in, without needing consensus or certainty.',
    sections: [
      { h: 'What it is', p: ['Commitment is clarity plus buy-in. Great teams make clear, timely decisions and move forward with buy-in from everyone, even those who voted against. Politics is choosing words and actions based on how you want others to react rather than what you think. Most reasonable people do not need to get their way; they need to be heard and know their input was considered.'] },
      { h: 'Two traps', items: [
        { t: 'Consensus', d: 'Great teams find buy-in even when complete agreement is impossible.' },
        { t: 'Certainty', d: 'Great teams unite behind a decision even with little assurance it is right. Better to decide boldly and be wrong, then change direction with equal boldness, than to waffle.' }] },
      { h: 'Tools', items: [
        { t: 'Cascading messaging', d: 'At the end of a meeting, explicitly review key decisions and agree what to communicate to others.' },
        { t: 'Deadlines', d: 'Set clear dates for decisions and honor them with discipline.' },
        { t: 'Contingency and worst-case analysis', d: 'Discuss contingency plans up front, or clarify the worst case for a hard decision.' },
        { t: 'Low-risk exposure therapy', d: 'Practice decisiveness on low-risk decisions with little analysis. Teams usually find the quality better than expected.' }] },
      { h: 'The role of the leader', p: ['Be comfortable making a decision that may turn out wrong. Keep pushing the group for closure and keep to the schedule. Do not put too high a premium on certainty or consensus.'] },
    ],
  },
  {
    id: 'accountability', part: 'Part 3: The Team', title: 'Dysfunction 4: Accountability', minutes: 4, tool: 'dysfunctions',
    summary: 'Let peers hold each other to the standard.',
    sections: [
      { h: 'What it is', p: ['Accountability is willingness to call peers on performance or behavior that hurts the team. The essence of the dysfunction is not tolerating the discomfort of that conversation. Great teams "enter the danger" and show respect through high expectations. Peer pressure, the fear of letting down respected teammates, is more powerful than any policy or system.'] },
      { h: 'The enemy is ambiguity. Tools:', items: [
        { t: 'Publish goals and standards', d: 'Clarify publicly what the team must achieve, who delivers what, and how everyone must behave.' },
        { t: 'Simple, regular progress reviews', d: 'Team members regularly tell one another, verbally or in writing, how they feel teammates are doing against the stated goals and standards.' },
        { t: 'Team rewards', d: 'Shift rewards from individual performance to team achievement, so the team will not quietly stand by while a peer fails to pull their weight.' }] },
      { h: 'A team that holds each other accountable', list: ['Makes poor performers feel pressure to improve', 'Spots problems quickly by questioning approaches', 'Builds respect through the same high standards', 'Avoids excess bureaucracy around performance management'] },
      { h: 'The role of the leader', p: ['Let the team be the first and primary accountability mechanism. But be the final arbiter of discipline when the team fails, and make clear this is shared team responsibility, not consensus. You will step in when necessary.'] },
    ],
  },
  {
    id: 'results', part: 'Part 3: The Team', title: 'Dysfunction 5: Results', minutes: 4, tool: 'dysfunctions',
    summary: 'Keep the team focused on collective outcomes.',
    sections: [
      { h: 'What it is', p: ['The ultimate dysfunction is caring about something other than the collective goals. Results are not only financial: they are outcome-based performance, the goals the team plans to achieve in a period. The usual distractions are team status (being in the group is enough) and individual status (personal goals ahead of the team\'s).'] },
      { h: 'Tools', items: [
        { t: 'Public declaration of results', d: 'Teams willing to commit publicly to specific results work with more passion to achieve them.' },
        { t: 'Results-based rewards', d: 'Tie rewards, especially compensation, to achieving specific outcomes.' },
        { t: 'A scoreboard', d: 'Simple metrics everyone can look at to see quickly whether the team is succeeding.' }] },
      { h: 'Making it stick', list: [
        'Make results so clear that no one would consider doing something just to boost personal status or ego.',
        'Tie goals to larger organizational ambitions. Employees who do not understand their role in the organization\'s success are more likely to disengage.'] },
      { h: 'The role of the leader', p: ['More than with any other dysfunction, you set the tone. If people sense you value anything other than results, they take that as permission to do the same. Be selfless and objective, and reserve rewards and recognition for real contributions to group goals.'] },
    ],
  },
  {
    id: 'together', part: 'Part 4: Together', title: 'Tying it all together', minutes: 4,
    summary: 'The rewards of a functional team, and how the three books connect.',
    sections: [
      { h: 'The rewards', img: [{ src: '/img/5-behaviors-poster.jpg', alt: 'The Five Behaviors poster' }], p: ['Building a cohesive team is one of the few remaining competitive advantages. High-performing teams:'],
        list: ['Are comfortable asking for help, admitting mistakes and offering feedback', 'Tap into one another\'s skills', 'Avoid revisiting the same topics because of lack of buy-in', 'Make higher quality decisions and accomplish more in less time', 'Put critical topics on the table and have lively meetings', 'Align around common objectives', 'Retain star employees'] },
      { h: 'How the virtues overcome the dysfunctions', img: [{ src: '/img/five-dysfunctions-and-ideal-team-player-tabel.png', alt: 'Table connecting the five dysfunctions to the ideal team player virtues' }], items: [
        { t: 'Humble members', d: 'Can be vulnerable, engage in honest conflict and hold others accountable. They define success collectively and do not value status or ego.' },
        { t: 'Hungry members', d: 'Will engage in uncomfortable conflict and hold others accountable. They go above and beyond for results and always consider the next step.' },
        { t: 'Smart members', d: 'Understand group dynamics and can tactfully engage in productive conflict. They deal with others in the most effective way.' }] },
      { h: 'Your action path', p: ['Know your own strengths as Humble, Hungry and Smart, know your first team, learn how you most feel appreciated and how to show it to the people you spend the most time with. You will then see how your actions affect others, and be more likely to be vulnerable and build trust, engage in productive conflict, commit to group decisions, hold peers accountable, and put the team\'s results ahead of your own needs.'] },
    ],
  },
  {
    id: 'ex-histories', kind: 'exercise', part: 'Team exercises', title: 'Exercise: Personal Histories', minutes: 25, tool: 'dysfunctions', relatesTo: 'trust',
    summary: 'A low-risk first step to build trust. About 15 to 25 minutes.',
    sections: [
      { h: 'Purpose', p: ['Build trust by letting team members show vulnerability in a low-risk way, and understand one another at a fundamental level so they avoid false assumptions about behaviors and intentions. This is typically the first small step a team takes to start developing trust.'] },
      { h: 'Time required', p: ['15 to 25 minutes.'] },
      { h: 'Instructions', p: ['Go around the table and have everyone answer three questions about themselves. As the leader, go first.'],
        list: ['Where did you grow up?', 'How many siblings do you have, and where do you fall in that order?', 'Please describe a unique or interesting challenge or experience from your childhood.'] },
      { h: 'Debrief', p: ['Ask team members to share what they learned about one another that they did not already know. This reinforces the purpose and gives the conversation a natural ending.'] },
      { h: 'Next steps', p: ['This is the first of many exercises for building trust. Leaders will often reveal interesting personal information that was not known. Keep going with a behavior profile such as Myers-Briggs, and the Team Effectiveness exercise.'] },
      { h: 'Source', p: ['Originated in Lencioni, Overcoming the Five Dysfunctions of a Team: A Field Guide. Handout copyright The Table Group, Inc.'] },
    ],
  },
  {
    id: 'ex-effectiveness', kind: 'exercise', part: 'Team exercises', title: 'Exercise: Team Effectiveness', minutes: 90, tool: 'dysfunctions', relatesTo: 'trust',
    summary: 'Direct, actionable peer feedback. One to two hours.',
    sections: [
      { h: 'Purpose', p: ['Give team members a forum for focused, direct and actionable feedback about how their individual behavior can improve the performance of the team. Do this after Personal Histories, once there is some trust to build on.'] },
      { h: 'Time required', p: ['One or two hours, depending on team size and the skill of the facilitator.'] },
      { h: 'Step 1: Write it down', p: ['Everyone answers two questions about each other team member (not themselves):'],
        list: ['What is that person\'s single most important behavioral quality that contributes to the strength of the team? (their strength)', 'What is that person\'s single most important behavioral quality that detracts from the strength of the team? (their weakness or problematic behavior)'] },
      { h: 'Note', p: ['Answers must be written down, so people commit to them and are not tempted to change them based on what others say.'] },
      { h: 'Steps 2 to 5: Share, leader first', list: [
        'Start with the leader of the team. Everyone reads their positive responses about the leader, one by one.',
        'The leader responds: "Any surprises? Any questions for clarification?"',
        'Everyone reads their negative responses about the leader, one by one.',
        'Repeat the same sequence for every member of the team.'] },
      { h: 'Step 6: Commit', p: ['When everyone has received input, each person summarizes aloud the one or two key take-aways they will work on, and emails them to the leader.'] },
      { h: 'Next steps', p: ['At the next team off-site, have each member report on progress for each area for improvement, and ask the team for their observations.'] },
      { h: 'Source', p: ['Originated in Lencioni, Overcoming the Five Dysfunctions of a Team: A Field Guide. Handout copyright The Table Group, Inc.'] },
    ],
  },
];

// The three books, summarized from the first page of the TEAMWORK guide.
export const BOOKS: { intro: string; books: Book[]; together: string } = {
  intro: 'To understand teamwork, we start with the individual and then look at the team. Three books give us the tools. Once you understand the material, the assessments help build up each person and then build them into a team.',
  books: [
    { part: 'Part 1', title: 'The Ideal Team Player', author: 'Patrick Lencioni', subtitle: 'Attributes of an ideal team player', cover: '/img/ideal-team-player-book-cover.jpg',
      summary: 'To understand teamwork, we start with the individual. The three attributes are Humble, Hungry and Smart, and the book shows what individuals who have all three, two, or just one look like. It includes interview guides, employee assessments, and how to develop current employees.',
      lessons: ['idealplayer', 'hiring', 'developing', 'embedding'], assessment: 'teamplayer' },
    { part: 'Part 2', title: 'The 5 Languages of Appreciation in the Workplace', author: 'Gary Chapman and Paul White', subtitle: 'Attributes of appreciation', cover: '/img/five-langiages-of-apprection-in-workplace-book-cover.jpg',
      summary: 'When working as part of a team it is essential to know how to show meaningful appreciation. The languages of appreciation are like personality traits: each employee values one language more than another. Knowing your own most valued language is as important as knowing those you work with.',
      lessons: ['appreciation'], assessment: 'appreciation' },
    { part: 'Part 3', title: 'The Five Dysfunctions of a Team', author: 'Patrick Lencioni', subtitle: 'Attributes of a team', cover: '/img/five-dysfunctions-teams-book-cover.jpg',
      summary: 'Knowing the personal attributes of individual team players is the first half of a successful team. The second half is understanding the attributes of the team as a team. Just as individuals have strengths and weaknesses, so does the team as a whole. The book names the five dysfunctions and how to overcome them.',
      lessons: ['fivedysfunctions', 'trust', 'conflict', 'commitment', 'accountability', 'results'], assessment: 'dysfunctions' },
  ],
  together: 'By knowing how you fit in a team with your strengths as an ideal team player, how you best receive appreciation, and how to show appreciation, you take the first steps toward a successful team. Then, using the five dysfunctions, you build those individuals into a team.',
};


