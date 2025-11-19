
import { BrowserMetadata, NetworkInfo } from '../types';

declare const CryptoJS: any;

/**
 * Generates a Canvas Fingerprint.
 * Browsers render text and shapes slightly differently based on OS, GPU, and Font Smoothing.
 * This creates a unique hash for the device.
 */
const getCanvasFingerprint = (): string | null => {
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        canvas.width = 200;
        canvas.height = 50;

        // Draw Text with specific font/colors
        ctx.textBaseline = "top";
        ctx.font = "16px 'Arial'";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#f60";
        ctx.fillRect(125, 1, 62, 20);
        ctx.fillStyle = "#069";
        ctx.fillText("NGO-Auth-v1", 2, 15);
        ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
        ctx.fillText("NGO-Auth-v1", 4, 17);

        // Draw blending shapes
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = "rgb(255,0,255)";
        ctx.beginPath();
        ctx.arc(50, 50, 50, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgb(0,255,255)";
        ctx.beginPath();
        ctx.arc(100, 50, 50, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgb(255,255,0)";
        ctx.beginPath();
        ctx.arc(75, 100, 50, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();

        const dataURL = canvas.toDataURL();
        return CryptoJS.SHA256(dataURL).toString(CryptoJS.enc.Hex);
    } catch (e) {
        console.warn("Canvas Fingerprint failed", e);
        return null;
    }
};

/**
 * Gets WebGL Renderer Info.
 * Identifies the specific GPU model and Vendor.
 */
const getWebGLInfo = (): string | null => {
    try {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
        if (!gl) return null;

        const debugInfo = (gl as WebGLRenderingContext).getExtension("WEBGL_debug_renderer_info");
        if (!debugInfo) return null;

        const vendor = (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        const renderer = (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);

        return `${vendor} ~ ${renderer}`;
    } catch (e) {
        return null;
    }
};

/**
 * Gets detailed network information if available.
 */
const getNetworkInfo = (): NetworkInfo => {
    const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    if (!conn) return {};

    return {
        effectiveType: conn.effectiveType,
        rtt: conn.rtt,
        downlink: conn.downlink,
        saveData: conn.saveData
    };
};

/**
 * Aggregates all browser metadata.
 */
export const getDetailedBrowserMetadata = async (): Promise<BrowserMetadata> => {
    const { userAgent, platform, language, vendor } = navigator;
    const { width, height, colorDepth, pixelDepth } = window.screen;

    // Wait for idle to not block main thread if complex
    const canvasHash = getCanvasFingerprint();
    const webglRenderer = getWebGLInfo();
    const networkInfo = getNetworkInfo();

    return {
        userAgent,
        platform,
        language,
        vendor,
        cookiesEnabled: navigator.cookieEnabled,
        doNotTrack: navigator.doNotTrack,
        screenResolution: `${width}x${height}`,
        colorDepth,
        pixelDepth,
        deviceMemory: (navigator as any).deviceMemory || 'N/A',
        hardwareConcurrency: navigator.hardwareConcurrency || 'N/A',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        touchSupport: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
        canvasHash,
        webglRenderer,
        networkInfo,
        audioContextHash: null // Placeholder for future audio fingerprinting
    };
};
