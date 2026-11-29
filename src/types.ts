export type AppSection = 'home' | 'discover' | 'updates' | 'installed' | 'tasks' | 'settings';

export interface PackageItem {
  name: string;
  id: string;
  version: string;
  availableVersion: string;
  source: string;
  manager?: string;
}

export interface SystemInfo {
  platform: string;
  release: string;
  arch: string;
  wingetAvailable: boolean;
  wingetVersion: string | null;
  appVersion: string;
  message: string;
}

export interface OperationResult {
  ok: boolean;
  code: number | null;
  error?: string;
  output: string;
  taskId: string;
  durationMs: number;
}

export interface TaskEvent {
  taskId: string;
  kind: 'start' | 'progress' | 'success' | 'error';
  label: string;
  message: string;
  output?: string;
  durationMs?: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  checkUpdatesOnLaunch: boolean;
  closeToTray: boolean;
}

export interface NasbyarApi {
  getSystemInfo: () => Promise<SystemInfo>;
  searchPackages: (query: string) => Promise<PackageItem[]>;
  getInstalledPackages: () => Promise<PackageItem[]>;
  getUpdates: () => Promise<PackageItem[]>;
  getPackageDetails: (id: string) => Promise<string>;
  installPackage: (id: string) => Promise<OperationResult>;
  updatePackage: (id: string) => Promise<OperationResult>;
  updateAllPackages: () => Promise<OperationResult>;
  uninstallPackage: (id: string) => Promise<OperationResult>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<AppSettings>;
  openWingetGuide: () => Promise<void>;
  openLogsFolder: () => Promise<string>;
  onTaskOutput: (callback: (payload: TaskEvent) => void) => () => void;
}

declare global {
  interface Window {
    nasbyar?: NasbyarApi;
  }
}
