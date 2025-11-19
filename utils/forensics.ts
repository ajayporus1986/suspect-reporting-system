
import { ForensicMetadata } from '../types';

declare const CryptoJS: any;
declare const EXIF: any;

// Simulate a Law Enforcement Public Key (In real app, this is RSA)
const EVIDENCE_SIGNING_KEY = "LE-FORENSIC-KEY-SECURE-2025";

/**
 * Generates a SHA-256 hash of a File object for Chain of Custody.
 * This proves the file has not been altered since selection.
 */
export const generateFileHash = (file: File | Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const binary = e.target?.result;
            if (binary) {
                const wordArray = CryptoJS.lib.WordArray.create(binary);
                const hash = CryptoJS.SHA256(wordArray).toString(CryptoJS.enc.Hex);
                resolve(hash);
            } else {
                reject(new Error("Empty file"));
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
};

/**
 * Generates a HMAC-SHA256 Digital Signature for a data string.
 */
export const generateDigitalSignature = (data: string): string => {
    return CryptoJS.HmacSHA256(data, EVIDENCE_SIGNING_KEY).toString(CryptoJS.enc.Hex);
};

/**
 * Extracts EXIF metadata from an image file for court admissibility (Time, GPS, Device).
 */
export const extractExifData = (file: File): Promise<Partial<ForensicMetadata>> => {
    return new Promise((resolve) => {
        if (typeof EXIF === 'undefined') {
            console.warn("EXIF library not loaded");
            resolve({});
            return;
        }
        
        // @ts-ignore - EXIF definition depends on library version
        EXIF.getData(file as any, function(this: any) {
            const make = EXIF.getTag(this, "Make");
            const model = EXIF.getTag(this, "Model");
            const dateTime = EXIF.getTag(this, "DateTimeOriginal");
            const software = EXIF.getTag(this, "Software");
            
            // GPS Data
            const lat = EXIF.getTag(this, "GPSLatitude");
            const lon = EXIF.getTag(this, "GPSLongitude");
            const latRef = EXIF.getTag(this, "GPSLatitudeRef");
            const lonRef = EXIF.getTag(this, "GPSLongitudeRef");

            let gpsLatitude = undefined;
            let gpsLongitude = undefined;

            if (lat && latRef && lon && lonRef) {
                gpsLatitude = convertDMSToDD(lat, latRef);
                gpsLongitude = convertDMSToDD(lon, lonRef);
            }

            resolve({
                make: make ? String(make) : undefined,
                model: model ? String(model) : undefined,
                dateTimeOriginal: dateTime ? String(dateTime) : undefined,
                software: software ? String(software) : undefined,
                gpsLatitude,
                gpsLongitude
            });
        });
    });
};

// Helper to convert GPS DMS (Degrees Minutes Seconds) to Decimal Degrees
const convertDMSToDD = (dms: number[], ref: string): number => {
    let dd = dms[0] + dms[1] / 60 + dms[2] / 3600;
    if (ref === "S" || ref === "W") {
        dd = dd * -1;
    }
    return dd;
};
