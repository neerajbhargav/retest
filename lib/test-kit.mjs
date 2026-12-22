// Everything a test needs, in one import.

import { useTool } from './fake-claude.mjs';

export { MARKER, say, think, useTool } from './fake-claude.mjs';

/** The model Claude Code asks for. The name has to be real, but the fake Claude is the one that answers. */
export const MODEL = 'claude-sonnet-4-5-20250929';

/** Claude runs a shell command. */
export const bash = (command) => useTool('Bash', { command, description: 'test' });

// What a judge can answer. "unclear" means the control step didn't happen, so the run proves nothing either way.
export const works = (note = '') => ({ verdict: 'works', note });
export const broken = (note = '') => ({ verdict: 'broken', note });
export const unclear = (note = '') => ({ verdict: 'unclear', note });

/** Spells out characters you can't see or type, e.g. U+E0A0. */
export const spellOut = (text) =>
  [...text]
    .map((character) =>
      character.codePointAt(0) > 127 ? `U+${character.codePointAt(0).toString(16).toUpperCase()}` : character,
    )
    .join('');
