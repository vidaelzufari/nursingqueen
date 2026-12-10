import { summarizeDay } from "@/domain/daySummary";
import i18n from "@/i18n";
import { useFeedbackStore } from "./useFeedbackStore";
import { formatVolume } from "@/domain/units";
import { useSettingsStore } from "./useSettingsStore";
import { create } from "zustand";
import { isSameDay } from "date-fns";
import {
  bottleRepository,
  nursingRepository,
  pumpRepository,
} from "@/db/repositories";
import { BottleEvent, MilkType, NursingSession, NursingSide, PumpEvent } from "@/db/types";

interface LogState {
  babyId: string | null;
  nursingSessions: NursingSession[];
  pumpEvents: PumpEvent[];
  bottleEvents: BottleEvent[];

  refresh: (babyId: string) => void;
  openNursingSession: () => NursingSession | null;

  // Zero-friction capture actions — every one saves immediately, no form.
  startNursing: (side?: NursingSide) => void;
  stopNursing: () => void;
  logNursingAt: (startedAt: Date, endedAt: Date, side?: NursingSide) => void;
  logNursingPreset: (minutes: number, side?: NursingSide) => void;
  logPump: () => PumpEvent;
  addPumpDetail: (id: string, leftMl: number | null, rightMl: number | null) => void;
  addPumpTotal: (id: string, totalMl: number) => void;
  logBottle: (ml: number | null, milkType: MilkType) => BottleEvent;

  updateNursing: (id: string, patch: Partial<Pick<NursingSession, "side" | "startedAt" | "endedAt" | "durationSeconds" | "note" | "milkMl">>) => void;
  updatePump: (id: string, patch: Partial<Pick<PumpEvent, "startedAt" | "leftMl" | "rightMl" | "totalMl" | "note">>) => void;
  updateBottle: (id: string, patch: Partial<Pick<BottleEvent, "ml" | "milkType" | "occurredAt" | "note">>) => void;

  deleteNursing: (id: string) => void;
  deletePump: (id: string) => void;
  deleteBottle: (id: string) => void;
}

export const useLogStore = create<LogState>()((set, get) => ({
  babyId: null,
  nursingSessions: [],
  pumpEvents: [],
  bottleEvents: [],

  refresh: (babyId) => {
    set({
      babyId,
      nursingSessions: nursingRepository.listByBaby(babyId),
      pumpEvents: pumpRepository.listByBaby(babyId),
      bottleEvents: bottleRepository.listByBaby(babyId),
    });
  },

  openNursingSession: () => get().nursingSessions.find((s) => s.endedAt === null) ?? null,

  startNursing: (side = "unknown") => {
    const { babyId } = get();
    if (!babyId) return;
    nursingRepository.startSession(babyId, side);
    get().refresh(babyId);
    useFeedbackStore.getState().show(i18n.t("feedback.nursingStarted"));
  },

  stopNursing: () => {
    const { babyId } = get();
    if (!babyId) return;
    const open = get().openNursingSession();
    if (open) {
      nursingRepository.stopSession(open.id);
      useFeedbackStore.getState().show(i18n.t("feedback.nursingSaved"));
    }
    get().refresh(babyId);
  },

  logNursingPreset: (minutes, side = "unknown") => {
    const { babyId } = get();
    if (!babyId) return;
    nursingRepository.logCompletedSession(babyId, minutes * 60, side);
    useFeedbackStore.getState().show(i18n.t("feedback.nursingSaved"));
    get().refresh(babyId);
  },

  logNursingAt: (startedAt, endedAt, side = "unknown") => {
    const { babyId } = get();
    if (!babyId) throw new Error("No active baby");
    const duration = (endedAt.getTime() - startedAt.getTime()) / 1000;
    nursingRepository.logCompletedSession(babyId, duration, side, endedAt);
    get().refresh(babyId);
    useFeedbackStore.getState().show(i18n.t("feedback.nursingSaved"));
  },

  logPump: () => {
    const { babyId } = get();
    if (!babyId) throw new Error("No active baby");
    const event = pumpRepository.logPending(babyId);
    get().refresh(babyId);
    useFeedbackStore.getState().show(i18n.t("feedback.pumpStarted"), () => get().deletePump(event.id));
    return event;
  },

  addPumpDetail: (id, leftMl, rightMl) => {
    const { babyId } = get();
    pumpRepository.addDetail(id, leftMl, rightMl);
    useFeedbackStore.getState().show(i18n.t("feedback.pumpSaved", { amount: formatVolume((leftMl ?? 0) + (rightMl ?? 0), useSettingsStore.getState().unit) }), () => get().deletePump(id));
    if (babyId) get().refresh(babyId);
  },

  addPumpTotal: (id, totalMl) => {
    const { babyId } = get();
    pumpRepository.addTotal(id, totalMl);
    useFeedbackStore.getState().show(i18n.t("feedback.pumpSaved", { amount: formatVolume(totalMl, useSettingsStore.getState().unit) }));
    if (babyId) get().refresh(babyId);
  },

  logBottle: (ml, milkType) => {
    const { babyId } = get();
    if (!babyId) throw new Error("No active baby");
    const event = bottleRepository.create({ babyId, ml, milkType });
    useFeedbackStore.getState().show(ml === null ? i18n.t("feedback.bottleNoAmount") : i18n.t("feedback.bottleSaved", { amount: formatVolume(ml, useSettingsStore.getState().unit) }), () => get().deleteBottle(event.id));
    get().refresh(babyId);
    return event;
  },

  updateNursing: (id, patch) => {
    const { babyId } = get();
    nursingRepository.update(id, patch);
    if (babyId) get().refresh(babyId);
  },
  updatePump: (id, patch) => {
    const { babyId } = get();
    pumpRepository.update(id, patch);
    if (babyId) get().refresh(babyId);
  },
  updateBottle: (id, patch) => {
    const { babyId } = get();
    bottleRepository.update(id, patch);
    useFeedbackStore.getState().show(i18n.t("feedback.updated"));
    if (babyId) get().refresh(babyId);
  },

  deleteNursing: (id) => {
    const { babyId } = get();
    nursingRepository.delete(id);
    if (babyId) get().refresh(babyId);
  },
  deletePump: (id) => {
    const { babyId } = get();
    pumpRepository.delete(id);
    if (babyId) get().refresh(babyId);
  },
  deleteBottle: (id) => {
    const { babyId } = get();
    bottleRepository.delete(id);
    if (babyId) get().refresh(babyId);
  },
}));

export interface StatusStripData {
  lastFeedAt: Date | null;
  lastNursingSide: NursingSide | null;
  todayNursingCount: number;
  todayBottleCount: number;
  todayPumpMl: number;
  todayBottleMl: number;
}

/** Pure derivation so it's trivially testable without touching the store/db. */
export function computeStatusStrip(
  nursingSessions: NursingSession[],
  pumpEvents: PumpEvent[],
  bottleEvents: BottleEvent[],
  now: Date
): StatusStripData {
  const unique = <T extends {id:string}>(rows:T[]) => [...new Map(rows.map(row=>[row.id,row])).values()];
  const recorded = (at:string) => Number.isFinite(Date.parse(at)) && Date.parse(at)<=now.getTime();
  nursingSessions=unique(nursingSessions).filter(s=>recorded(s.startedAt)&&(!s.endedAt||(recorded(s.endedAt)&&Date.parse(s.endedAt)>=Date.parse(s.startedAt)))).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt));
  bottleEvents=unique(bottleEvents).filter(b=>recorded(b.occurredAt)).sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt));
  const lastNursing = nursingSessions[0] ?? null;
  const lastBottle = bottleEvents[0] ?? null;
  const candidates: { at: Date; kind: "nursing" | "bottle" }[] = [];
  if (lastNursing) candidates.push({ at: new Date(lastNursing.startedAt), kind: "nursing" });
  if (lastBottle) candidates.push({ at: new Date(lastBottle.occurredAt), kind: "bottle" });
  candidates.sort((a, b) => b.at.getTime() - a.at.getTime());
  const lastFeed = candidates[0] ?? null;

  const totals=summarizeDay(now,now,nursingSessions,bottleEvents,pumpEvents,[],[]);
  const todayNursingCount=nursingSessions.filter(s=>isSameDay(new Date(s.startedAt),now)).length;
  const todayPumpMl=totals.pumpMl, todayBottleMl=totals.bottleMl;

  return {
    lastFeedAt: lastFeed?.at ?? null,
    lastNursingSide: lastNursing?.side ?? null,
    todayNursingCount,
    todayBottleCount:bottleEvents.filter(s=>isSameDay(new Date(s.occurredAt),now)).length,
    todayPumpMl,
    todayBottleMl,
  };
}
