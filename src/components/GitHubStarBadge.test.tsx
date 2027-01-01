import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { GitHubStarBadge } from './GitHubStarBadge';

const REPO = 'Ph4n70mC0de/tactile-qr-studio';

describe('GitHubStarBadge', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('renders the Star link pointing to the GitHub repository when fetch is disabled', () => {
    render(<GitHubStarBadge repo={REPO} fetchEnabled={false} />);

    const link = screen.getByRole('link', { name: new RegExp(`Star\\s+${REPO}\\s+on\\s+GitHub`, 'i') });
    expect(link).toHaveAttribute('href', `https://github.com/${REPO}`);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByLabelText('Users who starred this repository')).not.toBeInTheDocument();
  });

  it('fetches and displays live star count, stargazer avatars, and overflow count', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/stargazers?per_page=5')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              { id: 1, login: 'alice', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4', html_url: 'https://github.com/alice' },
              { id: 2, login: 'bob', avatar_url: 'https://avatars.githubusercontent.com/u/2', html_url: 'https://github.com/bob' },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ stargazers_count: 7 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    render(<GitHubStarBadge repo={REPO} fetchEnabled={true} />);

    await waitFor(() => {
      expect(screen.getByText('7')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('link', { name: 'alice starred this repository' })).toHaveAttribute(
      'href',
      'https://github.com/alice'
    );
    expect(screen.getByAltText('alice')).toHaveAttribute(
      'src',
      'https://avatars.githubusercontent.com/u/1?v=4&s=56'
    );
    expect(screen.getByAltText('bob')).toHaveAttribute(
      'src',
      'https://avatars.githubusercontent.com/u/2?s=56'
    );
    expect(screen.getByText('+5')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View 5 more stargazers on GitHub' })
    ).toHaveAttribute('href', `https://github.com/${REPO}/stargazers`);
  });

  it('degrades gracefully when the GitHub API fails or is rate-limited', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'API rate limit exceeded' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(<GitHubStarBadge repo={REPO} fetchEnabled={true} />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: new RegExp(`Star\\s+${REPO}\\s+on\\s+GitHub`, 'i') })).toBeInTheDocument();
    });

    expect(screen.queryByLabelText('Users who starred this repository')).not.toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/stargazers?per_page=5')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              { id: 1, login: 'alice', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/alice' },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ stargazers_count: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    const { container } = render(<GitHubStarBadge repo={REPO} fetchEnabled={true} />);

    await waitFor(() => {
      expect(screen.getByAltText('alice')).toBeInTheDocument();
    });

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
