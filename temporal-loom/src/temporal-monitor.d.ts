export type TemporalMonitorMode = 'sacred-timeline' | 'temporal-loom' | 'tempad-terminal';
export type TemporalMonitorTheme = 'tva-amber' | 'loom-emerald' | 'tempad-copper' | 'critical-crimson';
export type TemporalMonitorBezel = 'crt' | 'minimal' | 'none';

export interface TimelineBranch {
  id: string;
  label: string;
  realityCode: string;
  location: string;
  originX: number;
  reachX: number;
  direction: -1 | 1;
  amplitude: number;
  targetAmplitude: number;
  growthRate: number;
  phase: number;
  pruning: boolean;
  pruneProgress: number;
  selected: boolean;
  crossedRedline: boolean;
}

export interface BranchSpawnOptions {
  id?: string;
  label?: string;
  realityCode?: string;
  location?: string;
  originX?: number;
  reachX?: number;
  direction?: -1 | 1;
  amplitude?: number;
  targetAmplitude?: number;
  growthRate?: number;
  selected?: boolean;
}

export interface ExportPNGOptions {
  width?: number;
  height?: number;
  download?: boolean;
  filename?: string;
}

export interface ExportPNGResult {
  blob: Blob | null;
  dataUrl: string;
  width: number;
  height: number;
}

export declare class TemporalMonitorElement extends HTMLElement {
  mode: TemporalMonitorMode;
  theme: TemporalMonitorTheme;
  bezel: TemporalMonitorBezel;
  redline: number;
  loomLoad: number;
  throughput: number;
  paused: boolean;
  readonly branches: TimelineBranch[];

  addBranch(options?: BranchSpawnOptions): string;
  triggerNexusEvent(options?: BranchSpawnOptions): string;
  pruneBranch(branchId: string): boolean;
  pruneAll(): number;
  stabilizeLoom(): void;
  setData(branchDataList: BranchSpawnOptions[]): void;
  setTelemetry(patch: {
    unitId?: string;
    timelineId?: string;
    redline?: number;
    loomLoad?: number;
    throughput?: number;
    log?: string | { level?: 'info' | 'warn' | 'critical' | 'prune'; text: string };
  }): void;
  exportPNG(options?: ExportPNGOptions): Promise<ExportPNGResult>;
}

declare global {
  interface HTMLElementTagNameMap {
    'temporal-monitor': TemporalMonitorElement;
  }
}
