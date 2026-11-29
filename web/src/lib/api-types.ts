import { Correction, Employee, OwnerStoreSummary, PayPeriod, PublicStore, Timelog } from "@/types";

export interface SerializedEmployee extends Omit<Employee, "created_at"> {
  created_at: string;
}

export interface SerializedTimelog extends Omit<Timelog, "timestamp"> {
  timestamp: string;
}

export interface SerializedCorrection extends Omit<Correction, "old_timestamp" | "new_timestamp" | "created_at"> {
  old_timestamp: string | null;
  new_timestamp: string;
  created_at: string;
}

export interface SerializedPayPeriod extends Omit<PayPeriod, "closed_at"> {
  closed_at: string;
}

export interface SerializedOwnerStoreSummary extends Omit<OwnerStoreSummary, "created_at"> {
  created_at: string;
}

export type PublicStoreDto = PublicStore;

export interface SerializedScanEmployeeStatus {
  employee: SerializedEmployee;
  latest_log: SerializedTimelog | null;
  status: "IN" | "OUT";
}

export interface DashboardSnapshotDto {
  store: PublicStoreDto;
  employees: SerializedScanEmployeeStatus[];
}

export interface ReportsSnapshotDto {
  store: PublicStoreDto;
  employees: SerializedEmployee[];
  timelogs: SerializedTimelog[];
  corrections?: SerializedCorrection[];
  pay_periods?: SerializedPayPeriod[];
}

export interface StoreLookupDto {
  store: PublicStoreDto;
}

export interface ScanRosterDto {
  store: PublicStoreDto;
  employees: SerializedScanEmployeeStatus[];
}

export interface OwnerStoreListDto {
  stores: SerializedOwnerStoreSummary[];
}

export interface OwnerStoreRosterDto {
  store: SerializedOwnerStoreSummary;
  employees: SerializedEmployee[];
}

export interface MeDto {
  email: string;
  stores: { id: string; name: string; qr_token: string; role: "owner" | "manager" }[];
}

export interface StoreMember {
  email: string;
  role: "owner" | "manager";
}
