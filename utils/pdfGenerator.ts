
import { ReportData } from '../types';
import { logError } from '../services/errorReporting';

declare global {
    interface Window {
        jspdf: {
            jsPDF: any;
        };
    }
}

export const generatePdfReport = async (report: ReportData) => {
    try {
        if (typeof window.jspdf === 'undefined') {
            alert('PDF library loading...');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        let yPos = 20;
        
        const addLine = (label: string, val: string) => {
            if(yPos > 270) { doc.addPage(); yPos = 20; }
            doc.setFont(undefined, 'bold');
            doc.text(`${label}:`, 10, yPos);
            doc.setFont(undefined, 'normal');
            doc.text(`${val || 'N/A'}`, 50, yPos);
            yPos += 7;
        };
        
        const addHeader = (text: string) => {
             if(yPos > 260) { doc.addPage(); yPos = 20; }
             yPos += 5;
             doc.setFont(undefined, 'bold');
             doc.setFontSize(12);
             doc.text(text, 10, yPos);
             doc.line(10, yPos + 2, 200, yPos + 2);
             doc.setFontSize(10);
             doc.setFont(undefined, 'normal');
             yPos += 10;
        };

        // Header
        doc.setFontSize(16);
        doc.text(`Incident Report: ${report.caseId}`, 10, yPos);
        yPos += 10;
        
        // Status Block
        doc.setFontSize(10);
        doc.setFillColor(240, 240, 240);
        doc.rect(10, yPos, 190, 20, 'F');
        yPos += 7;
        doc.text(`Status: ${report.reportStatus.toUpperCase()}   |   Priority: ${report.priority}`, 15, yPos);
        yPos += 7;
        doc.text(`Submitted: ${new Date(report.submissionTimestamp).toLocaleString()}   |   Hash: ${report.reportHash.substring(0,12)}...`, 15, yPos);
        yPos += 15;

        addHeader("1. Subject Information");
        addLine("Name", report.suspect.name);
        addLine("Father's Name", report.suspect.fathersName);
        addLine("Physical", `${report.suspect.gender}, ${report.suspect.age}, ${report.suspect.height}`);
        addLine("Weight", `${report.suspect.weight} (${report.suspect.weightDetails})`);
        addLine("Build", report.suspect.build);
        addLine("Features", `Hair: ${report.suspect.hair}, Eyes: ${report.suspect.eyeColor}, Skin: ${report.suspect.skinColor}`);
        addLine("Vehicle", `${report.suspect.vehicleType} - ${report.suspect.vehicleModel} (${report.suspect.vehiclePlate})`);
        addLine("Vehicle Dir.", report.suspect.vehicleDirection);
        
        addHeader("2. Incident Details");
        addLine("Location", `${report.location.manualAddress}, ${report.location.city} (${report.location.pincode})`);
        addLine("Sequence", report.incident.sequenceOfEvents);
        addLine("Words Spoken", report.incident.wordsSpoken);
        addLine("Direction", report.incident.directionOfMovement);
        addLine("CCTV", `${report.incident.cctvNearby} - ${report.incident.cctvDetails}`);
        addLine("Sightings", `${report.incident.previousSightings} - ${report.incident.previousSightingsDetails}`);
        addLine("Conditions", report.incident.environmentalConditions);

        yPos += 5;
        doc.setFont(undefined, 'bold');
        doc.text("Full Description:", 10, yPos); yPos += 5;
        doc.setFont(undefined, 'normal');
        const splitDesc = doc.splitTextToSize(report.incident.fullDescription, 180);
        doc.text(splitDesc, 15, yPos);
        yPos += (splitDesc.length * 5) + 5;

        // Add Images
        if (report.location.landmarkPhoto || (report.evidencePhotos && report.evidencePhotos.length > 0)) {
            addHeader("3. Photographic Evidence");
            
             if (report.location.landmarkPhoto) {
                if (yPos > 200) { doc.addPage(); yPos = 20; }
                doc.text("Location Photo:", 10, yPos);
                yPos += 5;
                try {
                    doc.addImage(report.location.landmarkPhoto.dataUrl, 'JPEG', 15, yPos, 80, 60);
                    yPos += 65;
                } catch (e) { console.error("Err adding img", e); }
            }

            if (report.evidencePhotos && report.evidencePhotos.length > 0) {
                report.evidencePhotos.forEach((photo, idx) => {
                    if (yPos > 200) { doc.addPage(); yPos = 20; }
                    doc.text(`Suspect Evidence ${idx+1}:`, 10, yPos);
                    yPos += 5;
                    try {
                        doc.addImage(photo.dataUrl, 'JPEG', 15, yPos, 80, 60);
                        yPos += 65;
                    } catch (e) { console.error("Err adding img", e); }
                });
            }
        }

        // Internal Notes & Audit Trail
        if (report.internalNotes && report.internalNotes.length > 0) {
            addHeader("4. Official Audit Trail & Internal Notes");
            
            report.internalNotes.forEach(note => {
                if(yPos > 270) { doc.addPage(); yPos = 20; }
                
                doc.setFontSize(8);
                doc.setTextColor(100);
                doc.text(`${new Date(note.timestamp).toLocaleString()} - ${note.author} (${note.role})`, 10, yPos);
                yPos += 4;
                
                doc.setFontSize(10);
                doc.setTextColor(0);
                const noteText = doc.splitTextToSize(note.text, 180);
                doc.text(noteText, 15, yPos);
                yPos += (noteText.length * 5) + 4;
            });
        }

        // Footer
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Generated on ${new Date().toLocaleString()} | CONFIDENTIAL`, 10, 290);

        doc.save(`Case-${report.caseId}.pdf`);
    } catch (error) {
        logError(error);
        alert('Error generating PDF');
    }
};
