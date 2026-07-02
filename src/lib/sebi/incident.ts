/**
 * SEBI / CERT-In incident timeline profile (Sprint 40, S40-12).
 *
 * SEBI CSCRF requires REs to report cyber security incidents to CERT-In and the
 * Exchange within the CERT-In-mandated window — 6 hours of detection (CERT-In
 * Directions 2022; CSCRF Cyber Audit TOR clause 20(b), standards RS.MA.S1 /
 * RS.CO.S3). This is far tighter than the DPDP 72-hour Board clock (lib/incident
 * /clock.ts), so SEBI incidents carry their own deadline, response phases and
 * CSCRF-specific evidence checklist.
 *
 * Pure module — `now` is injected for testability.
 */

const HOUR_MS = 60 * 60 * 1000;

/** CERT-In + Exchange reporting window from detection. */
export const CERTIN_REPORT_HOURS = 6;
/** Flag "due soon" inside this many hours of the deadline. */
export const CERTIN_DUE_SOON_HOURS = 2;

/** Reporting deadline = 6h from the detection/awareness timestamp. */
export function certinDeadline(detectedAt: Date): Date {
  return new Date(detectedAt.getTime() + CERTIN_REPORT_HOURS * HOUR_MS);
}

export type CertinClockState = "done" | "on_track" | "due_soon" | "overdue";

/** Classify the CERT-In reporting clock relative to `now`. */
export function certinClockStatus(
  deadline: Date,
  now: Date,
  reportedAt?: Date | null,
): CertinClockState {
  if (reportedAt) return "done";
  const remainingMs = deadline.getTime() - now.getTime();
  if (remainingMs < 0) return "overdue";
  if (remainingMs <= CERTIN_DUE_SOON_HOURS * HOUR_MS) return "due_soon";
  return "on_track";
}

/** Whole hours remaining until the deadline (negative if past). */
export function hoursToCertinDeadline(deadline: Date, now: Date): number {
  return Math.floor((deadline.getTime() - now.getTime()) / HOUR_MS);
}

export type IncidentPhase = {
  key: string;
  label: string;
  /** Target window from detection, human-readable. */
  target: string;
  description: string;
  standardCodes: string[];
};

/**
 * CSCRF incident response & recovery phases, in order. Targets are transcribed
 * from the Cyber Audit TOR (CERT-In 6h reporting; RTO 2h / RPO 15min recovery).
 */
export const INCIDENT_TIMELINE_PHASES: IncidentPhase[] = [
  {
    key: "detect",
    label: "Detect & triage",
    target: "Immediate",
    description:
      "Detect the incident via SOC/monitoring, triage severity (High/Medium/Low) per the incident-handling SOP.",
    standardCodes: ["DE.CM.S1", "RS.MA.S1"],
  },
  {
    key: "report_certin",
    label: "Report to CERT-In & Exchange",
    target: "Within 6 hours",
    description:
      "Report the incident to CERT-In and the Exchange (DL-SYSCYB / DL-INSP) within 6 hours of detection.",
    standardCodes: ["RS.MA.S1", "RS.CO.S3"],
  },
  {
    key: "contain",
    label: "Contain",
    target: "ASAP",
    description:
      "Contain the incident to prevent spread; collect and preserve volatile evidence.",
    standardCodes: ["RS.AN.S1", "RS.AN.S3"],
  },
  {
    key: "notify_customers",
    label: "Notify customers / activate CCMP",
    target: "Per impact",
    description:
      "For high-impact / broad-reach attacks act per the approved Cyber Crisis Management Plan; for low-impact inform affected customers.",
    standardCodes: ["RS.CO.S2"],
  },
  {
    key: "recover",
    label: "Recover critical operations",
    target: "RTO 2h · RPO 15min",
    description:
      "Restore critical operations within the prescribed RTO (2 hours) and RPO (15 minutes) using the response & recovery plan.",
    standardCodes: ["RC.RP.S2", "RC.RP.S4"],
  },
  {
    key: "rca_forensic",
    label: "RCA & forensic analysis",
    target: "Post-recovery",
    description:
      "Engage a forensic auditor, perform root-cause analysis and a compromise assessment via a CERT-In empanelled organisation; preserve forensic evidence.",
    standardCodes: ["GV.OC.S2", "RS.AN.S4", "RS.AN.S5"],
  },
  {
    key: "lessons",
    label: "Lessons learned & CCMP update",
    target: "Closure",
    description:
      "Incorporate lessons learned, update the CCMP/response & recovery plan and submit progress/RCA reports to SEBI.",
    standardCodes: ["RS.IM.S1", "RS.CO.S1"],
  },
];

export type IncidentEvidenceType = {
  key: string;
  label: string;
  description: string;
  standardCodes: string[];
};

/** CSCRF-specific evidence artifacts auditors expect for a cyber incident. */
export const CERTIN_EVIDENCE_TYPES: IncidentEvidenceType[] = [
  {
    key: "certin_report",
    label: "CERT-In / Exchange report",
    description:
      "Acknowledged incident report submitted to CERT-In and the Exchange within 6 hours.",
    standardCodes: ["RS.CO.S3"],
  },
  {
    key: "forensic_images",
    label: "Forensic images",
    description:
      "Forensically sound disk/memory images of affected systems, with chain-of-custody.",
    standardCodes: ["RS.AN.S3"],
  },
  {
    key: "system_logs",
    label: "System / network / SOC logs",
    description:
      "System, application, network and SOC logs covering the incident window.",
    standardCodes: ["PR.AA.S8", "DE.CM.S1"],
  },
  {
    key: "iocs",
    label: "IOCs / IOAs",
    description:
      "Indicators of compromise/attack, malware samples and C2 artifacts identified.",
    standardCodes: ["ID.RA.S2"],
  },
  {
    key: "rca_report",
    label: "Root cause analysis report",
    description:
      "RCA identifying the failed control, underlying cause and remediation.",
    standardCodes: ["RS.AN.S4"],
  },
  {
    key: "forensic_report",
    label: "Forensic / compromise-assessment report",
    description:
      "Forensic analysis and compromise assessment from a CERT-In empanelled organisation.",
    standardCodes: ["RS.AN.S5", "GV.OC.S2"],
  },
  {
    key: "ccmp_activation",
    label: "CCMP activation record",
    description:
      "Record of Cyber Crisis Management Plan activation and decisions for high-impact incidents.",
    standardCodes: ["RS.CO.S2", "RC.RP.S1"],
  },
  {
    key: "customer_notification",
    label: "Customer / stakeholder notification",
    description:
      "Evidence of notification to affected customers/investors and stakeholders.",
    standardCodes: ["RS.CO.S2"],
  },
  {
    key: "recovery_evidence",
    label: "Recovery / restore evidence",
    description:
      "Evidence of restoration within RTO/RPO, including backup-restore records.",
    standardCodes: ["RC.RP.S2", "RC.RP.S4"],
  },
];
