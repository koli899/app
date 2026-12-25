import {leaderboardController} from '../controllers/leaderboard.controller';

/**
 * Routes: /api/leaderboard is read-only (top 50 + your own standing).
 * The thin TanStack Start route file src/routes/api/leaderboard.ts delegates here.
 */
export const leaderboardRoutes={
 GET(request:Request){
  return leaderboardController.list(request);
 },
};
