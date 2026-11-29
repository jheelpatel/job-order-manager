export type CalcMode = "unit" | "sqin" | "per1000";

export interface JobProcess {
  id?: number;
  processName: string;
  supplier: string;
  sizeLw: string;
  calcMode: CalcMode;
  qty: number | null;
  rate: number | null;
  amount: number;
  prevRate: string;
}

export interface JobOrder {
  id?: number;
  jobNo: string;
  orderDate: string;
  month: string;
  serialNo: string;
  proCode: string;
  reqQty: number;
  partyName: string;
  jobName: string;
  colorSpec: string;
  spColor: string;
  materialName: string;
  gsm: number;
  paperRate: number;
  prevPaperRate: string;
  paperSupplier: string;
  sheets: number;
  part: number;
  printQty: number;
  ups: number;
  materialSizeLw: string;
  jobSizeLw: string;
  corrugationSize: string;
  corrugationGsm: string;
  reelDecal: string;
  remarks: string;
  jobStatus: string;
  billStatus: string;
  billNo: string;
  billDate: string;
  finalSupply: number | null;
  supplyRate: number;
  prevSupplyRate: string;
  processes: JobProcess[];
}

export interface NextNumbers {
  nextJobNo: string;
  nextSerialNo: string;
}

export interface ImportResult {
  imported: number;
  skipped: number;
}
