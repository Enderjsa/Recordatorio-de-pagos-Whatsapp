export interface MonthlyDetail {
  month: string;
  amount: number;
}

export type DebtStatus = 'pending' | 'scheduled' | 'sent' | 'failed';

export interface Debtor {
  id: string;
  name: string;
  phone: string;
  monthlyDetails: MonthlyDetail[];
  totalPending: number;
  status: DebtStatus;
  scheduledTime: string | null; // ISO format or date string
  customMessage?: string;
  lastSent: string | null;
}

export interface MessageTemplate {
  id: string;
  name: string;
  body: string; // Dynamic content using tags like {{nombre}}, {{total}}, {{meses}}, {{detalle}}
  tone: 'polite' | 'formal' | 'urgent' | 'custom';
}

export interface ParseReportRequest {
  rawText: string;
}

export interface ParseReportResponse {
  success: boolean;
  debtors: Omit<Debtor, 'id' | 'status' | 'scheduledTime' | 'lastSent'>[];
  error?: string;
}

export interface GenerateTemplateRequest {
  tone: string;
  schoolName: string;
  extraInstructions?: string;
}

export interface GenerateTemplateResponse {
  success: boolean;
  templateText: string;
  error?: string;
}
