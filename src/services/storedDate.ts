import { format, isValid, Locale } from "date-fns";

/** A damaged saved date remains empty and editable; never invent a replacement timestamp. */
export function formatStoredDate(value: string | null | undefined, pattern: string, locale?: Locale): string {
  if (!value) return "";
  const date = new Date(value);
  return isValid(date) ? format(date, pattern, { locale }) : "";
}
