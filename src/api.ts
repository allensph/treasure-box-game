export interface User {
  username: string;
}

export interface ScoreSummary {
  stats: { gamesPlayed: number; totalScore: number; bestScore: number | null };
  recent: { id: number; score: number; createdAt: number }[];
}

async function request<T>(method: 'GET' | 'POST', url: string, body?: object): Promise<T> {
  let response: Response;
  let data: any;
  try {
    response = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
    });
    data = response.status === 204 ? undefined : await response.json();
  } catch {
    // Network failure, or a static host that answers /api with something other than JSON.
    throw new Error('Cannot reach the server.');
  }
  if (!response.ok) throw new Error(data?.error ?? 'Request failed.');
  return data as T;
}

export const getCurrentUser = () => request<{ user: User | null }>('GET', '/api/me');

export const authenticate = (mode: 'signin' | 'signup', username: string, password: string) =>
  request<{ user: User }>('POST', `/api/${mode}`, { username, password });

export const signOut = () => request<void>('POST', '/api/signout');

export const getScores = () => request<ScoreSummary>('GET', '/api/scores');

export const saveScore = (username: string, score: number) =>
  request<ScoreSummary>('POST', '/api/scores', { username, score });
