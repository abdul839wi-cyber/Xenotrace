export type XenotraceEmployee = {
  id: string;              // Firestore doc id
  employeeId?: string;     // your generated employeeId if present
  fullName?: string;
  name?: string;
  title?: string;
  dept?: string;
  status?: string;
  workEmail?: string;
  email?: string;
  maskedPhone?: string;
  phoneMasked?: string;
  responsibilities?: string[];
  risk?: "low" | "medium" | "high" | string;
};
