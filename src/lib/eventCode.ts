/** A 6-character, human-typeable event code (used for /join's manual entry
 *  and as the app's internal routing slug for /event/:code, /guest/:code). */
export const generateCode = (): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};
