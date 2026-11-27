import { useState, type FormEvent } from 'react';
import { authenticate, type User } from '../api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface AuthScreenProps {
  onSignedIn: (user: User) => void;
  onPlayAsGuest: () => void;
}

export function AuthScreen({ onSignedIn, onPlayAsGuest }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signup';
  const title = isSignUp ? 'Sign Up' : 'Sign In';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { user } = await authenticate(mode, username, password);
      onSignedIn(user);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  const switchMode = () => {
    setMode(isSignUp ? 'signin' : 'signup');
    setError('');
  };

  // Spacing and width use inline styles: src/index.css is precompiled and lacks those utilities.
  return (
    <div
      className="w-full p-6 rounded-xl shadow-lg border-2 border-amber-400 bg-amber-200/80"
      style={{ maxWidth: '24rem' }}
    >
      <h2 className="text-2xl mb-4 text-center text-amber-900">{title}</h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="username" className="text-amber-900">Username</Label>
          <Input
            id="username"
            autoComplete="username"
            value={username}
            onChange={event => setUsername(event.target.value)}
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]+"
            title="Letters, numbers and underscores only"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-amber-900">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
            minLength={8}
            maxLength={128}
          />
        </div>

        {isSignUp && (
          <p className="text-sm text-amber-800">
            Username: 3-20 letters, numbers or underscores. Password: at least 8 characters.
          </p>
        )}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <Button type="submit" disabled={submitting} className="bg-amber-600 text-white">
          {submitting ? 'Please wait...' : title}
        </Button>
      </form>

      <div className="flex flex-col gap-2" style={{ marginTop: '1rem' }}>
        <Button type="button" variant="link" onClick={switchMode} disabled={submitting}>
          {isSignUp ? 'Already have an account? Sign In' : 'No account yet? Sign Up'}
        </Button>
        <Button type="button" variant="outline" onClick={onPlayAsGuest} disabled={submitting}>
          Play as Guest
        </Button>
      </div>
    </div>
  );
}
