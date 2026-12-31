import { defineSchedule, hourly, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { previewAvailability } from "./preview-availability";

const previewSchedule = defineSchedule({
  id: "hourly-preview-availability",
  workflow: previewAvailability,
  cadence: hourly(),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({ workflows: [previewAvailability], triggers: [previewSchedule] });