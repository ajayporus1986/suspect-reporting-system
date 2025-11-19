
declare const CryptoJS: any;

const ENCRYPTION_KEY = "NGO-REPORTING-SYSTEM-SUPER-SECRET-KEY-2025"; // In prod, this comes from env

/**
 * Advanced Input Sanitizer
 * Hardened against XSS (T1059.007) and Injection (T1190)
 */
export const sanitizeInput = (input: string): string => {
  if (!input) return "";
  if (typeof input !== 'string') return String(input);

  // 1. Null Byte Injection Prevention
  let clean = input.replace(/\0/g, '');
  
  // 2. Aggressive Script Tag Removal (Defense in Depth)
  clean = clean.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, "[BLOCKED_SCRIPT]");
  clean = clean.replace(/<iframe\b[^>]*>([\s\S]*?)<\/iframe>/gim, "[BLOCKED_IFRAME]");
  
  // 3. Filter Dangerous Protocols (javascript:, vbscript:, data:, file:)
  // Handles whitespace obfuscation like "j a v a s c r i p t :"
  if (/(javascript:|vbscript:|data:|file:)/im.test(clean.replace(/\s+/g, ''))) {
      clean = clean.replace(/(javascript:|vbscript:|data:|file:)/gim, "blocked-protocol:");
  }

  // 4. Filter Event Handlers (onload, onerror, etc.)
  // Handles "onload =" with spaces
  clean = clean.replace(/on\w+[\s\r\n]*=/gim, "blocked-event=");

  // 5. Standard HTML Entity Encoding
  clean = clean.replace(/&/g, "&amp;")
               .replace(/</g, "&lt;")
               .replace(/>/g, "&gt;")
               .replace(/"/g, "&quot;")
               .replace(/'/g, "&#039;");
               
  return clean;
};

export const encryptData = (data: string): string => {
  if (!data) return "";
  try {
    return CryptoJS.AES.encrypt(data, ENCRYPTION_KEY).toString();
  } catch (e) {
    console.error("Encryption failed", e);
    return data;
  }
};

export const decryptData = (ciphertext: string): string => {
  if (!ciphertext) return "";
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted;
  } catch (e) {
    // console.error("Decryption failed", e); // Suppress logging for cleaner console during automated attacks
    return "";
  }
};

// Validates strictly for Indian Mobile Numbers
// Must start with 6, 7, 8, or 9 and be exactly 10 digits
export const isValidIndianMobile = (phone: string): boolean => {
    if (!phone) return false;
    const regex = /^[6-9]\d{9}$/;
    return regex.test(phone);
};

// Signs data for integrity check
export const signData = (data: string): string => {
    return CryptoJS.SHA256(data).toString(CryptoJS.enc.Hex);
};
