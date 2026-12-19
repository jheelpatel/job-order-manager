export type CalcMode = "unit" | "sqin" | "per1000" | "fixed";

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
  batchNo?: string;
  orderRate?: number;
  prevOrderRate?: string;
  reqQty: number;
  partyName: string;
  jobName: string;
  colorSpec: string;
  spColor: string;
  materialName: string;
  gsm: number;
  gsmUnit?: "GSM" | "KG" | string;
  paperRate: number;
  prevPaperRate: string;
  paperSupplier: string;
  sheets: number;
  part: number;
  printQty: number;
  ups: number;
  finalCnt?: number | null;
  materialSizeLw: string;
  jobSizeLw: string;
  corrugationSize: string;
  corrugationGsm: string;
  reelDecal: string;
  remarks: string;
  jobStatus: string;
  challanNo?: string;
  challanDate?: string;
  packetsJson?: string;
  billStatus: string;
  billNo: string;
  billDate: string;
  finalSupply: number | null;
  supplyRate: number;
  prevSupplyRate: string;
  stockPrintingPlace?: string;
  stockOpening?: number;
  stockInward?: number;
  stockInwardDate?: string;
  stockIssuedDate?: string;
  processes: JobProcess[];
}

export interface StockEntry {
  id?: number;
  jobOrderId?: number | null;
  printingPlace: string;
  materialName: string;
  sizeLw: string;
  gsm: number;
  entryType: "Opening Stock" | "Purchase / Inward" | "Issued to Machine" | string;
  sheetsIn: number;
  sheetsOut: number;
  entryDate: string;
  referenceNote: string;
}

export interface StockLastUsedJob {
  jobId: number;
  serialNo: string;
  jobNo: string;
  partyName: string;
  jobName: string;
  usedDate: string;
  sheetsUsed: number;
}

export interface StockBucket {
  key: string;
  printingPlace: string;
  materialName: string;
  sizeLw: string;
  gsm: number;
  opening: number;
  inward: number;
  issued: number;
  closing: number;
  lastUsedJob?: StockLastUsedJob | null;
  entries: StockEntry[];
}

export interface NextNumbers {
  nextJobNo: string;
  nextSerialNo: string;
}

export interface ImportResult {
  imported: number;
  skipped: number;
}

export interface FormSuggestions {
  parties: string[];
  jobNames: string[];
  colors: string[];
  specialColors: string[];
  materials: string[];
  paperSuppliers: string[];
  processSuppliers: string[];
  processSuppliersByName: Record<string, string[]>;
  printingPlaces: string[];
  materialSizes: string[];
  jobSizes: string[];
  customProcesses: string[];
}
