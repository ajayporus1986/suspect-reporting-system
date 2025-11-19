
import { ReportData } from '../types';

export const exportReportsToCsv = (reports: ReportData[]) => {
    if (!reports || reports.length === 0) {
        alert("No data to export");
        return;
    }

    const processString = (str: string | undefined | number | null) => {
        if (str === null || str === undefined) return "";
        return `"${String(str).replace(/"/g, '""').replace(/\n/g, ' ')}"`;
    };

    // Define headers for ALL requested fields
    const headers = [
        "Case ID", "Submission Date", "Time", "Report Status", "Priority", "Credibility Score", "Report Type",
        
        // Reporter
        "Reporter Name", "Reporter Phone", "Reporter Tier", "IP Address", "Device Fingerprint",
        
        // Suspect
        "Suspect Name", "Suspect Father", "Age", "Gender", "Race", "Height", "Weight", "Build",
        "Hair", "Eyes", "Skin Color", "Facial Hair", "Distinguishing Marks", "Clothing Top", "Clothing Bottom",
        "Vehicle Type", "Vehicle Model", "Vehicle Plate", "Vehicle Direction",
        
        // Incident
        "Incident Date", "Incident Time", "Pincode", "City", "State", "Manual Address", "Landmark",
        "GPS Latitude", "GPS Longitude",
        "Lighting", "Weather", "Environmental Description", "Full Description", "Words Spoken",
        
        // Compliance
        "Consent Version", "Digital Signature",

        // ASSETS (Base64 Labeled)
        "Asset_Landmark_Photo_Base64",
        "Asset_Suspect_Photo_1_Base64",
        "Asset_Suspect_Photo_2_Base64",
        "Asset_Audio_Environment_Base64",
        "Asset_Audio_Description_Base64"
    ];

    const rows = reports.map(r => {
        // Assets
        const landmark = r.location.landmarkPhoto ? r.location.landmarkPhoto.dataUrl : "";
        const susp1 = r.evidencePhotos[0] ? r.evidencePhotos[0].dataUrl : "";
        const susp2 = r.evidencePhotos[1] ? r.evidencePhotos[1].dataUrl : "";
        const audioEnv = r.incident.environmentalAudio ? r.incident.environmentalAudio.dataUrl : "";
        const audioDesc = r.incident.audioEvidence ? r.incident.audioEvidence.dataUrl : "";

        return [
            r.caseId, r.submissionTimestamp, r.incident.time, r.reportStatus, r.priority, r.credibilityScore, r.reportType,
            
            r.reporter.name, r.reporter.phone, r.reporter.tier, r.reporter.ipAddress, r.reporter.deviceFingerprint,
            
            r.suspect.name, r.suspect.fathersName, r.suspect.age, r.suspect.gender, r.suspect.race, r.suspect.height, r.suspect.weight, r.suspect.build,
            r.suspect.hair, r.suspect.eyeColor, r.suspect.skinColor, r.suspect.facialHair, r.suspect.tattoos, r.suspect.clothingTop, r.suspect.clothingPants,
            r.suspect.vehicleType, r.suspect.vehicleModel, r.suspect.vehiclePlate, r.suspect.vehicleDirection,
            
            r.incident.date, r.incident.time, r.location.pincode, r.location.city, r.location.state, r.location.manualAddress, r.location.landmark,
            r.location.autoGps?.latitude, r.location.autoGps?.longitude,
            r.incident.lighting, r.incident.weather, r.incident.environmentalConditions, r.incident.fullDescription, r.incident.wordsSpoken,
            
            r.consent?.version, r.digitalSignature,

            // Assets (Data contained within report row)
            landmark, susp1, susp2, audioEnv, audioDesc
        ].map(processString).join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    // Memory efficient download for large Base64 strings
    const link = document.createElement('a');
    if (link.download !== undefined) { 
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `Full_Incident_Export_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};
