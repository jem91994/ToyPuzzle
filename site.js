// Saves scores to BoredSquad, when the game is opened from there. Opened as a plain
// file, or by someone who isn't logged in, it does nothing and the game plays the same.
// Rubik's Cube and Paper Dive each have a copy of this file.

const site = (() => {
  const id = /^\/games\/([a-z0-9-]+)\//.exec(location.pathname)?.[1]; // the game's id in BoredSquad's games.js
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function ask(path, body) {
    const response = await fetch(`/api/solo/${id}${path}`, body && { method: 'POST', body: JSON.stringify(body) });
    return { status: response.status, ...(await response.json()) };
  }

  return {
    leaderboard: id && `/leaderboard/${id}`,
    login: id && `/login?next=/play/${id}`,

    /** { name, best }, or null for a guest. `best` is null until there's a score. */
    async me() {
      if (!id) return null;
      try {
        const { name, best } = await ask('');
        return name ? { name, best } : null;
      } catch {
        return null;
      }
    },

    /** Call this when a game starts. The site times it, so it can tell which scores are possible. */
    async start() {
      if (!id) return null;
      try {
        const answer = await ask('/start', {});
        return answer.run ? answer : null;
      } catch {
        return null;
      }
    },

    /** Resolves to { best, record }, or { problem } if the site didn't take it. */
    async finish(result) {
      for (const pause of [0, 1500, 5000]) {
        await wait(pause);
        try {
          const answer = await ask('/finish', result);
          if (answer.status === 200) return answer;
          if (answer.status < 500) return { problem: answer.error };
        } catch { /* no connection: try again */ }
      }
      return { problem: 'BoredSquad couldn’t be reached, so that one wasn’t saved.' };
    },
  };
})();
