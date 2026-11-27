import type { ScoreSummary, User } from '../api';
import { Button } from './ui/button';

interface PlayerBarProps {
  /** `null` means guest mode. */
  user: User | null;
  summary: ScoreSummary | null;
  error: string;
  onSignOut: () => void;
  onSignIn: () => void;
}

export function PlayerBar({ user, summary, error, onSignOut, onSignIn }: PlayerBarProps) {
  return (
    <div className="mb-8 flex flex-col items-center gap-2 text-sm text-amber-800">
      <div className="flex items-center gap-4">
        <span>{user ? `Signed in as ${user.username}` : 'Guest mode — scores are not saved'}</span>
        <Button type="button" variant="outline" size="sm" onClick={user ? onSignOut : onSignIn}>
          {user ? 'Sign Out' : 'Sign In'}
        </Button>
      </div>

      {user && summary && (
        <>
          <div>
            Games: {summary.stats.gamesPlayed} | Total: ${summary.stats.totalScore} | Best:{' '}
            {summary.stats.bestScore === null ? '-' : `$${summary.stats.bestScore}`}
          </div>
          {summary.recent.length > 0 && (
            <div>
              Recent (newest first):{' '}
              {summary.recent.map(game => (
                <span
                  key={game.id}
                  title={new Date(game.createdAt).toLocaleString()}
                  style={{ marginLeft: '0.5rem' }}
                >
                  ${game.score}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {error && <p role="alert" className="text-red-600">{error}</p>}
    </div>
  );
}
