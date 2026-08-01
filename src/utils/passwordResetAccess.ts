import { MemberData } from "../services/api";

export const PASSWORD_RESET_ACCESS_KEY = "adzona_password_reset_access";
export const PASSWORD_RESET_ACCESS_EVENT = "adzona_password_reset_access_updated";

export type PasswordResetAccess = {
  memberIds: string[];
};

export const getPasswordResetAccess = (): PasswordResetAccess => {
  try {
    const saved = JSON.parse(localStorage.getItem(PASSWORD_RESET_ACCESS_KEY) || "null");
    return {
      memberIds: Array.isArray(saved?.memberIds) ? saved.memberIds.map(String) : [],
    };
  } catch {
    return { memberIds: [] };
  }
};

export const canChangeOtherPasswords = (user: MemberData | null | undefined): boolean => {
  if (!user || user.role === "CLIENT") return false;
  if (user.role === "CEO") return true;
  const access = getPasswordResetAccess();
  return access.memberIds.includes(String(user.id));
};
