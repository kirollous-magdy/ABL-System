import { MemberData } from "../services/api";

export const SETTINGS_TOOLS_ACCESS_KEY = "adzona_settings_tools_access";
export const SETTINGS_TOOLS_ACCESS_EVENT = "adzona_settings_tools_access_updated";

export type SettingsToolsAccess = {
  memberIds: string[];
};

export const getSettingsToolsAccess = (): SettingsToolsAccess => {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_TOOLS_ACCESS_KEY) || "null");
    return {
      memberIds: Array.isArray(saved?.memberIds) ? saved.memberIds.map(String) : [],
    };
  } catch {
    return { memberIds: [] };
  }
};

export const canAccessSettingsTools = (user: MemberData | null | undefined) => {
  if (!user || user.role === "CLIENT") return false;
  if (user.role === "CEO") return true;
  return user.canAccessSettingsTools === true;
};
