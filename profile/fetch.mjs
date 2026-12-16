import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));
const outDir = path.join(__dirname, 'data');
const outFile = path.join(outDir, 'github.json');

const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('[fetch] GITHUB_TOKEN is not set. Skipping GitHub data fetch; cards will use sample data.');
  process.exit(0);
}

const query = `
  query ProfileData($login: String!) {
    user(login: $login) {
      login
      name
      avatarUrl
      followers {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
            }
          }
        }
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage {
            name
          }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
              }
            }
          }
        }
      }
    }
  }
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards-fetch',
  },
  body: JSON.stringify({ query, variables: { login: config.username } }),
});

if (!res.ok) {
  console.error(`[fetch] GitHub API returned HTTP ${res.status}: ${await res.text()}`);
  process.exit(1);
}

const payload = await res.json();
if (payload.errors?.length) {
  console.error('[fetch] GitHub GraphQL errors:', payload.errors.map((e) => e.message).join('; '));
  process.exit(1);
}

const user = payload.data?.user;
if (!user) {
  console.error(`[fetch] GitHub user "${config.username}" was not found.`);
  process.exit(1);
}

const stars = user.repositories.nodes.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

const languageTotals = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node?.name;
    if (!name || !edge.size) continue;
    languageTotals.set(name, (languageTotals.get(name) || 0) + edge.size);
  }
}

const languages = [...languageTotals.entries()]
  .map(([name, size]) => ({ name, size }))
  .sort((a, b) => b.size - a.size);

const weeks = (user.contributionsCollection.contributionCalendar.weeks || []).map((week) => ({
  days: (week.contributionDays || []).map((day) => ({
    date: day.date,
    count: day.contributionCount,
    weekday: day.weekday,
  })),
}));

const data = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  name: user.name,
  avatarUrl: user.avatarUrl,
  followers: user.followers?.totalCount ?? 0,
  repos: user.repositories.totalCount ?? 0,
  stars,
  commits: user.contributionsCollection.totalCommitContributions ?? 0,
  pullRequests: user.contributionsCollection.totalPullRequestContributions ?? 0,
  issues: user.contributionsCollection.totalIssueContributions ?? 0,
  restrictedContributions: user.contributionsCollection.restrictedContributionsCount ?? 0,
  totalContributions: user.contributionsCollection.contributionCalendar.totalContributions ?? 0,
  languages,
  calendar: {
    total: user.contributionsCollection.contributionCalendar.totalContributions ?? 0,
    weeks,
  },
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outFile, JSON.stringify(data, null, 2) + '\n');
console.log(
  `[fetch] Saved ${outFile} — ${data.repos} repos, ${data.stars} stars, ` +
    `${data.commits} commits, ${data.totalContributions} contributions, ` +
    `${data.languages.length} languages, ${data.calendar.weeks.length} weeks.`
);
