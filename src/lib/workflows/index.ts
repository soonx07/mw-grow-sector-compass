import { defineSchedule, hourly, registerWorkflows } from "@lovable.dev/workflows-sdk";

import { incomeClosing } from "./income-closing";

const schedule = defineSchedule({
  id: "income-closing-hourly",
  workflow: incomeClosing,
  cadence: hourly(),
  timeZone: "Asia/Kolkata",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({ workflows: [incomeClosing], triggers: [schedule] });
