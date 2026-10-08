export type BackupTable = {
  name: string;
  rows: Record<string, unknown>[];
};

export type SiteSnapshot = {
  storage: 'postgres' | 'local';
  schema: string;
  tables: BackupTable[];
};

export interface BackupRepository {
  snapshot(): Promise<SiteSnapshot>;
  validate(snapshot: SiteSnapshot): Promise<void>;
  restore(snapshot: SiteSnapshot): Promise<void>;
}
