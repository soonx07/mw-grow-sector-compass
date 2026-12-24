import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";

import { runDueClosings } from "./run.server";

export const incomeClosing = createWorkflow({
  id: "income-closing",
  version: "v1",
  description: "Runs the automatic income closings (Short-Term ROI and Brokerage Commission) when their Indian-time closing moment has come.",
  output: z.object({ closings: z.number() }),
}).handler(async (ctx) => {
  const closings = await ctx.step("run-due-closings", () => runDueClosings(), {
    meta: {
      title: "Run due income closings",
      description: `Runs each income closing that the admin switched to automatic and whose closing time has passed.
- Uses Indian Standard Time and the day, time and frequency saved under Income Closing.
- Skips a closing already done for the same period, so no income is generated twice.
- Short-Term ROI pays each completed month of each Short-Term investment once, at the monthly rate in Plan Settings.
- Brokerage Commission pays up to 15 sponsors above each member a share of that ROI, at the saved level percentages.
- Members get a notice that income is ready to claim; nothing is credited to a wallet until an admin releases the claim.`,
    },
  });
  return { closings };
});
