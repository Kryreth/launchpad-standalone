import type { IStorage } from "../storage";
import {
  DachiStreamStage1Service,
  type DachiStreamStage1Log,
  type DachiStreamStage1State,
} from "./stage1/DachiStreamStage1Service";

/**
 * StreamDachi Core Brain (root orchestrator)
 *
 * The goal is to keep the external API stable for routes/UI,
 * while moving orchestration out of a single stage file.
 *
 * Today: delegates to Stage 1 (which owns the live Twitch buffer + phase flow).
 * Future: can fan out into stage2/stage3/etc once those stages become active.
 */
export class StreamDachiCoreService {
  private readonly storage: IStorage;
  private readonly stage1: DachiStreamStage1Service;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.stage1 = new DachiStreamStage1Service(storage);
  }

  // --------
  // Lifecycle
  // --------
  async start(
    onMessageSelected: (message: any, context: string) => Promise<void>,
    onStatusChange?: (status: string) => void
  ): Promise<void> {
    // Stage 1 currently drives the pipeline. Keep behavior identical.
    await this.stage1.start(onMessageSelected, onStatusChange);
  }

  stop(): void {
    this.stage1.stop();
  }

  pause(): void {
    this.stage1.pause();
  }

  resume(): void {
    this.stage1.resume();
  }

  reset(): void {
    this.stage1.reset();
  }

  resetSelectedTwitchSelection(): void {
    this.stage1.resetSelectedTwitchSelection();
  }

  // --------
  // Settings / knobs
  // --------
  updateCycleInterval(seconds: number): void {
    this.stage1.updateCycleInterval(seconds);
  }

  getCycleInterval(): number {
    return this.stage1.getCycleInterval();
  }

  updateNoResponseMaxRetries(maxRetries: number): void {
    this.stage1.updateNoResponseMaxRetries(maxRetries);
  }

  // --------
  // Observability
  // --------
  getState(): DachiStreamStage1State {
    return this.stage1.getState();
  }

  getLogs(): DachiStreamStage1Log[] {
    return this.stage1.getLogs();
  }

  /** Push logs into Stage 1 monitor (used for phase/stage error surfacing in UI). */
  log(type: DachiStreamStage1Log["type"], message: string, data?: any) {
    (this.stage1 as any).log?.(type, message, data);
  }

  /** Write AI response into Stage 1 logs so the UI "Generated AI Response" box updates. */
  logAIResponse(response: string) {
    (this.stage1 as any).logAIResponse?.(response);
  }

  getBufferMessages(): any[] {
    return this.stage1.getBufferMessages();
  }

  async getPhase1Diagnostics(): Promise<any> {
    return this.stage1.getPhase1Diagnostics();
  }

  // --------
  // Input
  // --------
  addMessage(message: any): void {
    this.stage1.addMessage(message);
  }

  // --------
  // Safety watchdog
  // --------
  kickIfOverdue(): void {
    if (typeof (this.stage1 as any).kickIfOverdue === "function") {
      (this.stage1 as any).kickIfOverdue();
    }
  }

  // --------
  // Compatibility helpers
  // --------
  getCurrentStage(): string {
    if (typeof (this.stage1 as any).getCurrentStage === "function") {
      return (this.stage1 as any).getCurrentStage();
    }
    return "stage1";
  }
}

export type StreamDachiCoreState = DachiStreamStage1State;
export type StreamDachiCoreLog = DachiStreamStage1Log;
