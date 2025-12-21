export type ApprovalBand = "Staff" | "Manager" | "Director" | "VP/C-Level";
export type RiskLevel = "High" | "Medium" | "Low";

export type CompanyConfig = {
  identity: {
    legalName: string;
    brandName: string;
    domain: string;
    primaryIndustry: string;
    secondaryIndustry?: string;
    businessType: string;
    customerType: string;
    sizeBracket: string;
    stage: string;
    yearsInOperation: string;
    hqCountry: string;
    hqCity: string;
    operatingCountries: string[];
    remoteModel: string;
  };
  culture: {
    primaryNameCulture: string;
    secondaryNameCultures: string[];
    language: string;
    englishVariant: string;
    formality: string;
  };
  org: {
    departments: string[];
    leadershipPct: number;
    managementPct: number;
    staffPct: number;
    requiredRoles: string[];
  };
  comms: {
    emailDomain: string;
    emailPattern: "firstname.lastname";
    aliasAllowed: boolean;
    sharedMailboxesAllowed: boolean;
  };
  vendorFinance: {
    approvalHierarchy: boolean;
    approvalLimits: Record<ApprovalBand, string>;
  };
  rules: {
    noRealNamesConfirmed: boolean;
    bannedWords: string[];
    uniqueNames: boolean;
    uniqueEmails: boolean;
    uniquePhones: boolean;
  };
  profilePrefs: {
    honeytokenPct: number;
    seed: string;
  };
};

export type EmployeeProfile = {
  employeeId: string;
  fullName: string;
  preferredName: string;
  title: string;
  department: string;
  seniority: "Leadership" | "Management" | "Staff";
  reportsToEmployeeId?: string;

  workEmail: string;
  voiceContactMasked: string;
  location: string;
  timeZone: string;

  responsibilities: string[];
  typicalEmailSubjects: string[];

  approvalBand: ApprovalBand;
  approvalScope: string;
  guardrails: string[];

  risk: RiskLevel;
  is_honeytoken: boolean;
};
