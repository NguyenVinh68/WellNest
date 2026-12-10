import { router } from "../trpc";
import { aiRouter } from "./ai";
import { authRouter } from "./auth";
import { dataRouter } from "./data";
import { habitsRouter, journalRouter, settingsRouter, sleepRouter } from "./records";
import { shareRouter } from "./share";

export const appRouter = router({
  auth: authRouter,
  data: dataRouter,
  journal: journalRouter,
  sleep: sleepRouter,
  habits: habitsRouter,
  settings: settingsRouter,
  share: shareRouter,
  ai: aiRouter,
});
export type AppRouter = typeof appRouter;
