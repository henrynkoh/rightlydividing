const prepare = [
  "Use one official public HTTPS source and record the date you checked it.",
  "Summarize only what changed in up to three lines. Leave out personal, health, and account information.",
  "If the source is missing, conflicting, or unverified, stop for follow-up. Do not approve or publish.",
];
const approve = "Compare the proposed update with the original source before approving the run.";
const publish = [
  "Replace the SCdesk placeholder and save. Reopen the draft and compare its title, summary, and source before publishing locally.",
  "Record recurring corrections in this business’s SCdb for future runs.",
];

export const publicResourceBrief = {
  id: "public-resource-brief",
  title: "Public resource brief",
  placeholder: "Replace this placeholder with a verified public resource update. Include the date you checked the source.",
  checklist: [...prepare, approve, ...publish],
  deskChecklist: [...prepare, ...publish],
} as const;
