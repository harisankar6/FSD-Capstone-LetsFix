export const isEmail = (v) => typeof v === "string" && /^\S+@\S+\.\S+$/.test(v.trim());
export const isPhone = (v) => typeof v === "string" && /^[6-9]\d{9}$/.test(v.trim());
export const isObjectId = (v) => typeof v === "string" && /^[a-f\d]{24}$/i.test(v);
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
