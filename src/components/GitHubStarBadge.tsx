/// <reference types="vite/client" />
import { useEffect, useState } from 'react';

export interface Stargazer {
  id: number;
  login: string;
  avatar_url: string;
  html_url: string;
}

interface CachedStarData {
  timestamp: number;
  starCount: number | null;
  stargazers: Stargazer[];
}

export interface GitHubStarBadgeProps {
  repo?: string;
  fetchEnabled?: boolean;
}

const DEFAULT_REPO = 'Ph4n70mC0de/tactile-qr-studio';
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_AVATARS = 5;

function formatStarCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(count);
}

function readCache(cacheKey: string): CachedStarData | null {
  try {
    const raw = window.sessionStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedStarData;
    if (typeof parsed.timestamp !== 'number' || Date.now() - parsed.timestamp > CACHE_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(cacheKey: string, data: CachedStarData): void {
  try {
    window.sessionStorage.setItem(cacheKey, JSON.stringify(data));
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

function withAvatarSize(url: string): string {
  return url.includes('?') ? `${url}&s=56` : `${url}?s=56`;
}

export function GitHubStarBadge({
  repo = DEFAULT_REPO,
  fetchEnabled = import.meta.env.MODE !== 'test',
}: GitHubStarBadgeProps) {
  const [data, setData] = useState<{
    repo: string;
    starCount: number | null;
    stargazers: Stargazer[];
  }>(() => {
    if (!fetchEnabled) {
      return { repo, starCount: null, stargazers: [] };
    }
    const cached = readCache(`gh-stars:${repo}`);
    return cached
      ? { repo, starCount: cached.starCount, stargazers: cached.stargazers }
      : { repo, starCount: null, stargazers: [] };
  });

  useEffect(() => {
    if (!fetchEnabled) return;

    const cacheKey = `gh-stars:${repo}`;
    const cached = readCache(cacheKey);
    if (cached && data.repo === repo) {
      return;
    }

    const controller = new AbortController();

    async function loadStars() {
      try {
        if (cached) {
          if (!controller.signal.aborted) {
            setData({ repo, starCount: cached.starCount, stargazers: cached.stargazers });
          }
          return;
        }

        const [repoRes, stargazersRes] = await Promise.all([
          fetch(`https://api.github.com/repos/${repo}`, {
            signal: controller.signal,
            headers: { Accept: 'application/vnd.github+json' },
          }),
          fetch(`https://api.github.com/repos/${repo}/stargazers?per_page=${MAX_AVATARS}`, {
            signal: controller.signal,
            headers: { Accept: 'application/vnd.github+json' },
          }),
        ]);

        let nextCount: number | null = null;
        let nextStargazers: Stargazer[] = [];

        if (repoRes.ok) {
          const repoData = (await repoRes.json()) as { stargazers_count?: unknown };
          if (typeof repoData.stargazers_count === 'number') {
            nextCount = repoData.stargazers_count;
          }
        }

        if (stargazersRes.ok) {
          const rawList = (await stargazersRes.json()) as unknown;
          if (Array.isArray(rawList)) {
            nextStargazers = rawList
              .filter(
                (item): item is Stargazer =>
                  Boolean(item) &&
                  typeof item === 'object' &&
                  typeof (item as Stargazer).id === 'number' &&
                  typeof (item as Stargazer).login === 'string' &&
                  typeof (item as Stargazer).avatar_url === 'string' &&
                  typeof (item as Stargazer).html_url === 'string'
              )
              .slice(0, MAX_AVATARS);
          }
        }

        if (controller.signal.aborted) return;

        if (nextCount !== null || nextStargazers.length > 0) {
          setData({ repo, starCount: nextCount, stargazers: nextStargazers });
          writeCache(cacheKey, {
            timestamp: Date.now(),
            starCount: nextCount,
            stargazers: nextStargazers,
          });
        }
      } catch {
        // Silently degrade if offline, aborted, or rate-limited
      }
    }

    void loadStars();

    return () => {
      controller.abort();
    };
  }, [repo, fetchEnabled, data.repo]);

  const starCount = data.repo === repo ? data.starCount : null;
  const stargazers = data.repo === repo ? data.stargazers : [];

  const repoUrl = `https://github.com/${repo}`;
  const stargazersUrl = `${repoUrl}/stargazers`;
  const overflowCount =
    starCount !== null && starCount > stargazers.length ? starCount - stargazers.length : 0;

  return (
    <div className="inline-flex items-center gap-2.5">
      <a
        href={repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          starCount !== null
            ? `Star ${repo} on GitHub (${formatStarCount(starCount)} stars)`
            : `Star ${repo} on GitHub`
        }
        className="group/star cyber-button rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-2 border-violet-400/35 hover:border-fuchsia-300/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-3.5 h-3.5 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)] transition-transform duration-300 group-hover/star:scale-110 group-hover/star:rotate-12"
        >
          <path d="M12 2.25l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.14l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z" />
        </svg>
        <span>Star</span>
        {starCount !== null && (
          <span className="px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-300/30 text-violet-100 font-mono text-[11px] leading-none tabular-nums">
            {formatStarCount(starCount)}
          </span>
        )}
      </a>

      {stargazers.length > 0 && (
        <div
          aria-label="Users who starred this repository"
          className="inline-flex items-center -space-x-2"
        >
          {stargazers.map((user) => (
            <a
              key={user.id}
              href={user.html_url}
              target="_blank"
              rel="noopener noreferrer"
              title={`Starred by @${user.login}`}
              aria-label={`${user.login} starred this repository`}
              className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:z-10"
            >
              <img
                src={withAvatarSize(user.avatar_url)}
                alt={user.login}
                width={28}
                height={28}
                loading="lazy"
                className="w-7 h-7 rounded-full object-cover ring-2 ring-[#141626] border border-violet-400/55 hover:z-10 hover:scale-110 hover:border-fuchsia-300 transition-transform duration-200"
              />
            </a>
          ))}
          {overflowCount > 0 && (
            <a
              href={stargazersUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="View all stargazers"
              aria-label={`View ${overflowCount} more stargazers on GitHub`}
              className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#1e2138] ring-2 ring-[#141626] border border-violet-400/45 text-[10px] font-mono font-semibold text-violet-100 hover:border-fuchsia-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              +{overflowCount}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
