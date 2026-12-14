import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLanguage } from './LanguageContext';
import {
  DEFAULT_MODULES_CONFIG,
  LeaveWorkflowMode,
  ModulesConfig,
  parseModulesConfig,
  ToggleableModuleId,
} from '../../../shared/modules';
import {
  applyThemePalette,
  DEFAULT_PRIMARY_COLOR,
  generateThemePalette,
  normalizeHexColor,
  ThemePalette,
} from '../utils/themePalette';

export const DEFAULT_APP_ICON = '/openhr-icon.png';

export interface CompanyInfo {
  id?: string;
  name?: string;
  legal_name?: string;
  logo_url?: string;
  document_logo_url?: string;
  login_banner_url?: string;
  primary_color?: string;
  npwp?: string;
  bpjs_kesehatan_code?: string;
  bpjs_tk_code?: string;
  address?: string;
  phone?: string;
  email?: string;
  custom_domain?: string;
  purelymail_domain?: string;
  purelymail_from_address?: string;
  purelymail_api_token?: string;
  purelymail_smtp_pass?: string;
  modules_json?: string;
  modules?: ModulesConfig;
}

interface CompanyContextType {
  company: CompanyInfo | null;
  companyName: string;
  legalName: string;
  logoUrl: string | null;
  documentLogoUrl: string | null;
  hasCustomDocumentLogo: boolean;
  loginBannerUrl: string | null;
  isCustomCompany: boolean;
  initials: string;
  primaryColor: string;
  palette: ThemePalette;
  modules: ModulesConfig;
  isModuleEnabled: (id: ToggleableModuleId) => boolean;
  leaveWorkflow: LeaveWorkflowMode;
  refreshCompany: () => Promise<void>;
  updateCompanyLocal: (newInfo: Partial<CompanyInfo>) => void;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export const CompanyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tr, lang } = useLanguage();
  const [company, setCompany] = useState<CompanyInfo | null>(() => {
    try {
      const raw = localStorage.getItem('openhr_company_cache');
      return raw ? (JSON.parse(raw) as CompanyInfo) : null;
    } catch {
      return null;
    }
  });

  const fetchCompany = async () => {
    try {
      const res = await fetch('/api/public/company');
      if (res.ok) {
        const data = (await res.json()) as any;
        if (data?.needsSetup || !data?.company) {
          setCompany(null);
          try {
            localStorage.removeItem('openhr_company_cache');
          } catch {
            // ignore storage errors
          }
        } else {
          setCompany(data.company);
        }
      }
    } catch {
      // Keep the cached company profile when offline
    }
  };

  useEffect(() => {
    fetchCompany();
  }, []);

  useEffect(() => {
    if (!company) return;
    try {
      localStorage.setItem('openhr_company_cache', JSON.stringify(company));
    } catch {
      // ignore storage errors
    }
  }, [company]);

  const hasName = Boolean(company?.name && company.name.trim() !== '');
  const companyName = hasName ? company!.name!.trim() : 'HR & Payroll';
  const legalName = company?.legal_name || companyName;
  const logoUrl = company?.logo_url?.trim() || DEFAULT_APP_ICON;
  const hasCustomDocumentLogo = Boolean(company?.document_logo_url?.trim());
  const documentLogoUrl = company?.document_logo_url?.trim() || logoUrl;
  const loginBannerUrl = company?.login_banner_url?.trim() || null;
  const isCustomCompany = hasName && companyName !== 'HR & Payroll';

  // Compute 2-letter initials for company avatar
  let initials = 'HR';
  if (isCustomCompany && companyName) {
    // If name starts with PT / CV, check next words
    const cleanWords = companyName
      .replace(/^(PT|CV|UD|TBK|NV|FIRMA)\.?\s+/i, '')
      .trim()
      .split(/\s+/);
    if (cleanWords.length >= 2) {
      initials = (cleanWords[0][0] + cleanWords[1][0]).toUpperCase();
    } else if (cleanWords.length === 1 && cleanWords[0].length >= 2) {
      initials = cleanWords[0].substring(0, 2).toUpperCase();
    }
  }

  useEffect(() => {
    document.title = isCustomCompany
      ? `${companyName} - ${tr('Portal HR', 'HR Portal')}`
      : tr('openHR - Sistem HR & Penggajian', 'openHR - HR & Payroll System');
  }, [companyName, isCustomCompany, lang]);

  // Keep the Apple install title in sync with the company name
  useEffect(() => {
    const appName = isCustomCompany ? companyName : 'HR & Payroll';
    const cleaned = isCustomCompany
      ? companyName.replace(/^(PT|CV|UD|TBK|NV|FIRMA)\.?\s+/i, '').trim()
      : 'HR';
    const shortName =
      cleaned.length <= 15 ? cleaned : (cleaned.split(/\s+/)[0] || 'HR').slice(0, 15);

    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', shortName || appName);
  }, [companyName, isCustomCompany]);

  // Sync favicon with uploaded company logo (or default openHR icon)
  useEffect(() => {
    const iconEl = document.querySelector('link[rel="icon"]');
    if (!iconEl) return;
    iconEl.setAttribute('href', logoUrl);
    if (logoUrl === DEFAULT_APP_ICON) {
      iconEl.setAttribute('type', 'image/png');
    } else {
      iconEl.removeAttribute('type');
    }
  }, [logoUrl]);

  const primaryColor = normalizeHexColor(company?.primary_color || DEFAULT_PRIMARY_COLOR);
  const palette = generateThemePalette(primaryColor);

  useEffect(() => {
    applyThemePalette(primaryColor);
  }, [primaryColor]);

  const updateCompanyLocal = (newInfo: Partial<CompanyInfo>) => {
    setCompany((prev) => ({ ...(prev || {}), ...newInfo }));
  };

  const modules: ModulesConfig = company?.modules
    ? parseModulesConfig(company.modules as any)
    : company?.modules_json
      ? parseModulesConfig(company.modules_json)
      : { ...DEFAULT_MODULES_CONFIG };

  const isModuleEnabled = (id: ToggleableModuleId) => modules[id] !== false;
  const leaveWorkflow: LeaveWorkflowMode = modules.leave_workflow || 'three_stage';

  return (
    <CompanyContext.Provider
      value={{
        company,
        companyName,
        legalName,
        logoUrl,
        documentLogoUrl,
        hasCustomDocumentLogo,
        loginBannerUrl,
        isCustomCompany,
        initials,
        primaryColor,
        palette,
        modules,
        isModuleEnabled,
        leaveWorkflow,
        refreshCompany: fetchCompany,
        updateCompanyLocal,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
};

export const useCompany = (): CompanyContextType => {
  const context = useContext(CompanyContext);
  if (!context) {
    throw new Error('useCompany must be used within a CompanyProvider');
  }
  return context;
};
