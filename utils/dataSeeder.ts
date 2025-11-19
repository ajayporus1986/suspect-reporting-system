
import { ReportData, IdentityTier, LocationCoords, EvidenceFile } from '../types';
import { 
    VEHICLE_TYPES, BUILD_TYPES, SKIN_COLORS, FACIAL_HAIR_TYPES, SUSPECT_BEHAVIORS, WEIGHT_RANGES
} from '../constants';

// Tiny colored 1x1 pixel Base64 images to simulate evidence without bloating LocalStorage
const MOCK_IMAGE_BLUE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const MOCK_IMAGE_RED = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFhgHAAyT51gAAAABJRU5ErkJggg==";
const MOCK_AUDIO = "data:audio/webm;base64,UklGRiIAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; // Empty WAV container

// Comprehensive City Data for Map Visualization
const CITY_DATA: Record<string, {lat: number, lng: number, state: string}> = {
    "Delhi": { lat: 28.6139, lng: 77.2090, state: "Delhi" },
    "Mumbai": { lat: 19.0760, lng: 72.8777, state: "Maharashtra" },
    "Pune": { lat: 18.5204, lng: 73.8567, state: "Maharashtra" },
    "Nagpur": { lat: 21.1458, lng: 79.0882, state: "Maharashtra" },
    "Bangalore": { lat: 12.9716, lng: 77.5946, state: "Karnataka" },
    "Hyderabad": { lat: 17.3850, lng: 78.4867, state: "Telangana" },
    "Chennai": { lat: 13.0827, lng: 80.2707, state: "Tamil Nadu" },
    "Kolkata": { lat: 22.5726, lng: 88.3639, state: "West Bengal" },
    "Ahmedabad": { lat: 23.0225, lng: 72.5714, state: "Gujarat" },
    "Surat": { lat: 21.1702, lng: 72.8311, state: "Gujarat" },
    "Jaipur": { lat: 26.9124, lng: 75.7873, state: "Rajasthan" },
    "Lucknow": { lat: 26.8467, lng: 80.9462, state: "Uttar Pradesh" },
    "Kanpur": { lat: 26.4499, lng: 80.3319, state: "Uttar Pradesh" },
    "Srinagar": { lat: 34.0837, lng: 74.7973, state: "Jammu and Kashmir" },
    "Jammu": { lat: 32.7266, lng: 74.8570, state: "Jammu and Kashmir" },
    "Guwahati": { lat: 26.1445, lng: 91.7362, state: "Assam" },
    "Bhubaneswar": { lat: 20.2961, lng: 85.8245, state: "Odisha" },
    "Raipur": { lat: 21.2514, lng: 81.6296, state: "Chhattisgarh" },
    "Patna": { lat: 25.5941, lng: 85.1376, state: "Bihar" },
    "Chandigarh": { lat: 30.7333, lng: 76.7794, state: "Chandigarh" },
    "Amritsar": { lat: 31.6340, lng: 74.8723, state: "Punjab" },
    "Shimla": { lat: 31.1048, lng: 77.1734, state: "Himachal Pradesh" },
    "Ranchi": { lat: 23.3441, lng: 85.3096, state: "Jharkhand" },
    "Thiruvananthapuram": { lat: 8.5241, lng: 76.9366, state: "Kerala" },
    "Kochi": { lat: 9.9312, lng: 76.2673, state: "Kerala" },
    "Bhopal": { lat: 23.2599, lng: 77.4126, state: "Madhya Pradesh" },
    "Indore": { lat: 22.7196, lng: 75.8577, state: "Madhya Pradesh" },
    "Panaji": { lat: 15.4909, lng: 73.8278, state: "Goa" },
    "Dehradun": { lat: 30.3165, lng: 78.0322, state: "Uttarakhand" },
    "Agartala": { lat: 23.8315, lng: 91.2868, state: "Tripura" }
};

const NARRATIVE_FRAGMENTS = {
    starts: [
        "Subject observed loitering near the", "Individual seen taking photos of the", "Suspicious group gathered behind the",
        "Person attempting to enter the", "Subject was asking questions about security at the", "Observed a vehicle parked illegally near the",
        "Individual trying to hide face while walking near the", "Saw someone climbing the wall of the", "Person with heavy backpack waiting at the"
    ],
    locations: [
        "railway station entrance", "government storage facility", "main market square", "police checkpost", "bridge pillars",
        "local power station", "crowded bus terminal", "old abandoned warehouse", "VIP entry gate", "border fencing area"
    ],
    actions: [
        "and making frantic phone calls.", "and noting down guard shift times.", "and avoiding CCTV cameras.", 
        "while speaking in a foreign dialect.", "and handing over a small packet to another person.", "and looking very nervous when approached.",
        "before running away when they saw a police patrol.", "and using binoculars to scout the area.", "and trying to sell unregistered SIM cards."
    ],
    extras: [
        "They seemed to be carrying a weapon.", "They had multiple mobile phones.", "Their shoes were covered in mud unlike locals.",
        "They offered a bribe to the guard.", "They claimed to be tourists but had no ID.", "They were marking locations on a paper map."
    ]
};

const CLOTHING_DATA = {
    tops: ['Red T-Shirt', 'White Shirt', 'Black Hoodie', 'Blue Kurta', 'Grey Jacket', 'Green Polo', 'Dirty Vest', 'Checkered Shirt'],
    bottoms: ['Blue Jeans', 'Black Trousers', 'Khaki Pants', 'White Dhoti', 'Track Pants', 'Shorts', 'Cargo Pants'],
    shoes: ['White Sneakers', 'Black Boots', 'Leather Sandals', 'Flip Flops', 'Running Shoes', 'Barefoot', 'Brown Loafers'],
    accessories: ['Black Cap', 'Sunglasses', 'Backpack', 'Wristwatch', 'Gold Chain', 'Scarf', 'Turban', 'Surgical Mask']
};

const VEHICLE_DATA = {
    'Car': ['Maruti Swift', 'Hyundai i20', 'Toyota Innova', 'Honda City', 'Mahindra Scorpio', 'White Sedan'],
    'Motorcycle/Bike': ['Hero Splendor', 'Royal Enfield', 'Bajaj Pulsar', 'KTM Duke', 'TVS Apache'],
    'Scooter': ['Honda Activa', 'TVS Jupiter', 'Suzuki Access'],
    'Auto Rickshaw': ['Bajaj RE', 'Piaggio Ape'],
    'Truck': ['Tata 407', 'Ashok Leyland Lorry'],
    'Bus': ['Private Volvo', 'State Transport Bus'],
    'None': ['N/A']
};

const FIRST_NAMES = ["Rahul", "Amit", "Mohammed", "Suresh", "Raj", "Vikram", "Arjun", "Karan", "Abdul", "John", "Peter", "Deepak", "Sanjay", "Anil", "Sunil", "Ramesh", "Priya", "Sita", "Gita", "Anita", "Sunita", "Rohit", "Faizal", "Gurpreet"];
const LAST_NAMES = ["Kumar", "Singh", "Khan", "Sharma", "Patel", "Verma", "Yadav", "Das", "Gupta", "Malik", "Shah", "Reddy", "Nair", "Ansari", "Gill", "Roy", "Mishra"];

const VOICES = ["Deep and raspy", "High pitched", "Spoke very fast", "Stammered heavily", "Soft spoken", "Aggressive tone", "Local accent", "Foreign accent", "Mumbled words"];
const MANNERISMS = ["Walks with a limp", "Constantly looking back", "Shaking hands", "Biting nails", "Spitting frequently", "Smoking continuously", "Avoiding eye contact", "Checking phone every minute"];

const getRandomElement = <T>(arr: T[] | readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const getRandomDate = (start: Date, end: Date) => new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));

// Generate random coordinates within a radius (in km) of a center point for visual clustering
const getRandomCoords = (centerLat: number, centerLng: number, radiusKm: number): LocationCoords => {
    const r = radiusKm / 111.32; // Convert km to degrees approx
    const u = Math.random();
    const v = Math.random();
    const w = r * Math.sqrt(u);
    const t = 2 * Math.PI * v;
    const x = w * Math.cos(t);
    const y = w * Math.sin(t);
    
    // Adjust longitude for latitude
    const newx = x / Math.cos(centerLat * Math.PI / 180);

    return {
        latitude: centerLat + y,
        longitude: centerLng + newx,
        accuracy: getRandomInt(10, 100),
        timestamp: Date.now()
    };
};

const generateMockEvidence = (type: 'image' | 'audio', name: string): EvidenceFile => {
    return {
        name: name,
        type: type === 'image' ? 'image/png' : 'audio/webm',
        size: getRandomInt(1000, 50000),
        dataUrl: type === 'image' ? (Math.random() > 0.5 ? MOCK_IMAGE_BLUE : MOCK_IMAGE_RED) : MOCK_AUDIO,
        hash: Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2), // Fake SHA
        timestamp: new Date().toISOString(),
        forensics: type === 'image' ? {
            make: getRandomElement(['Samsung', 'Apple', 'Xiaomi', 'Vivo']),
            model: "Simulated Device",
            dateTimeOriginal: new Date().toISOString(),
            digitalSignature: "valid_sig_" + Math.random().toString(36).substring(7)
        } : undefined
    };
};

export const generateMockReports = (count: number = 300): ReportData[] => {
    const reports: ReportData[] = [];
    const reportTypes = ['Illegal Immigrant', 'Suspicious Person'] as const;
    const genders = ['Male', 'Female', 'Other'];
    const cities = Object.keys(CITY_DATA);
    const statuses = ['Pending', 'Under Review', 'Verified', 'False Alarm', 'Closed'];
    const priorities = ['LOW', 'HIGH'];

    for (let i = 0; i < count; i++) {
        const cityKey = getRandomElement(cities);
        const cityData = CITY_DATA[cityKey];
        
        // Randomized flags with better distribution
        const isAnonymous = i % 3 === 0; // 33% anonymous
        const hasEvidence = i % 2 === 0; // 50% evidence
        const hasAudio = i % 4 === 0; // 25% audio
        const hasNotes = i % 5 === 0; // 20% notes
        const isHighRisk = i % 10 === 0; // 10% high risk

        // Explicitly cycle status to ensure user sees all types
        const status = statuses[i % statuses.length] as any;
        const priority = isHighRisk ? 'HIGH' : priorities[i % priorities.length] as any;

        // Submission date logic (Last 6 months)
        const submissionDate = getRandomDate(new Date(new Date().setMonth(new Date().getMonth() - 6)), new Date());
        
        const gps = getRandomCoords(cityData.lat, cityData.lng, 15); // 15km radius spread

        const firstName = getRandomElement(FIRST_NAMES);
        const lastName = getRandomElement(LAST_NAMES);
        const suspectName = isAnonymous ? 'Unknown' : `${firstName} ${lastName}`;
        
        // Construct Narrative
        const narrative = `${getRandomElement(NARRATIVE_FRAGMENTS.starts)} ${getRandomElement(NARRATIVE_FRAGMENTS.locations)} ${getRandomElement(NARRATIVE_FRAGMENTS.actions)} ${getRandomElement(NARRATIVE_FRAGMENTS.extras)}`;

        // Vehicle Logic
        const vType = getRandomElement(Object.keys(VEHICLE_DATA)) as keyof typeof VEHICLE_DATA;
        const vModel = getRandomElement(VEHICLE_DATA[vType]);
        const vPlate = vType !== 'None' ? `${cityData.state.substring(0,2).toUpperCase()} ${getRandomInt(10, 99)} ${getRandomElement(['A','B','C','D'])} ${getRandomInt(1000, 9999)}` : 'N/A';

        // Mock Evidence Array
        const evidencePhotos: EvidenceFile[] = [];
        if (hasEvidence) {
            const count = getRandomInt(1, 3);
            for(let j=0; j<count; j++) {
                evidencePhotos.push(generateMockEvidence('image', `evidence_${i}_${j}.png`));
            }
        }

        const report: ReportData = {
            caseId: `MH-${cityKey.substring(0,3).toUpperCase()}-${submissionDate.getFullYear()}-${10000 + i}`, // Guaranteed unique ID
            reportHash: Math.random().toString(36).substring(2) + Date.now().toString(36),
            reportType: getRandomElement(reportTypes),
            priority: priority,
            credibilityScore: isAnonymous ? getRandomInt(30, 60) : getRandomInt(60, 99),
            submissionTimestamp: submissionDate.toISOString(),
            reporter: {
                tier: isAnonymous ? 'Tier 3' : (Math.random() > 0.5 ? 'Tier 1' : 'Tier 2'),
                name: isAnonymous ? undefined : `Citizen ${firstName}`,
                phone: isAnonymous ? undefined : `9${getRandomInt(100000000, 999999999)}`,
                phoneHash: isAnonymous ? undefined : "hashed_phone_" + i,
                ipAddress: `${getRandomInt(1, 255)}.${getRandomInt(0, 255)}.${getRandomInt(0, 255)}.${getRandomInt(0, 255)}`,
                deviceFingerprint: `fp_${i}_${Math.random().toString(36).substring(2)}`,
                browserMetadata: {
                    userAgent: "Mozilla/5.0 (Simulated Device)",
                    platform: "Win32",
                    language: "en-US",
                    vendor: "Google Inc.",
                    cookiesEnabled: true,
                    doNotTrack: "1",
                    screenResolution: "1920x1080",
                    colorDepth: 24,
                    pixelDepth: 24,
                    deviceMemory: 8,
                    hardwareConcurrency: 8,
                    timezone: "Asia/Kolkata",
                    touchSupport: false,
                    canvasHash: "sim_hash",
                    webglRenderer: "Adreno",
                    networkInfo: {},
                    audioContextHash: null
                }
            },
            suspect: {
                name: suspectName,
                fathersName: `${getRandomElement(FIRST_NAMES)} ${lastName}`, // Always populated
                age: `${getRandomInt(18, 65)} years`,
                gender: getRandomElement(genders) as any,
                race: getRandomElement(['North Indian', 'South Indian', 'East Asian', 'Dravidian', 'Aryan']),
                height: getRandomElement(['5ft 2in', '5ft 5in', '5ft 8in', '5ft 10in', '6ft 1in']),
                weight: getRandomElement(WEIGHT_RANGES),
                weightDetails: 'Appears healthy/average build',
                build: getRandomElement(BUILD_TYPES),
                hair: getRandomElement(['Black Short', 'Black Long', 'Grey Short', 'Bald', 'Brown Curly']),
                facialHair: getRandomElement(FACIAL_HAIR_TYPES),
                eyeColor: Math.random() > 0.8 ? 'Brown' : 'Black',
                skinColor: getRandomElement(SKIN_COLORS),
                facialDetails: getRandomElement(['Scar on forehead', 'Moles on cheek', 'Thick eyebrows', 'Glasses', 'None']),
                tattoos: Math.random() > 0.85 ? 'Dragon tattoo on arm' : 'None visible',
                mannerisms: getRandomElement(MANNERISMS),
                voice: getRandomElement(VOICES),
                clothingOuterwear: getRandomElement(['Denim Jacket', 'Leather Jacket', 'Raincoat', 'Hoodie', 'None']),
                clothingTop: getRandomElement(CLOTHING_DATA.tops),
                clothingPants: getRandomElement(CLOTHING_DATA.bottoms),
                clothingShoes: getRandomElement(CLOTHING_DATA.shoes),
                clothingAccessories: getRandomElement(CLOTHING_DATA.accessories),
                vehicleType: vType,
                vehicleModel: vModel,
                vehicleCondition: getRandomElement(['New', 'Old/Rusted', 'Dented', 'Scratched', 'Good']),
                vehiclePlate: vPlate,
                vehicleDirection: getRandomElement(['North towards Highway', 'South towards City Center', 'East towards Market', 'West towards Slums']),
                behaviors: [getRandomElement(SUSPECT_BEHAVIORS), getRandomElement(SUSPECT_BEHAVIORS)],
                behaviorDetails: 'Behaved erratically when approached.'
            },
            incident: {
                date: submissionDate.toISOString().split('T')[0],
                time: `${getRandomInt(0, 23).toString().padStart(2, '0')}:${getRandomInt(0, 59).toString().padStart(2, '0')}`,
                lighting: getRandomElement(['Daylight', 'Night (Streetlights)', 'Night (Pitch Black)', 'Dusk', 'Dawn']),
                weather: getRandomElement(['Clear', 'Rainy', 'Cloudy', 'Foggy', 'Windy']),
                environmentalConditions: narrative.split('.')[0] + '.', // Context from narrative
                environmentalAudio: hasAudio ? generateMockEvidence('audio', 'env_audio.webm') : null,
                sequenceOfEvents: narrative,
                wordsSpoken: Math.random() > 0.8 ? 'Heard speaking about "crossing" and "payment".' : 'Mumbled inaudibly.',
                directionOfMovement: getRandomElement(['North', 'South', 'East', 'West']),
                cctvNearby: Math.random() > 0.5 ? 'Yes' : 'No',
                cctvDetails: 'Camera visible on nearby shop pole.',
                previousSightings: Math.random() > 0.8 ? 'Yes' : 'No',
                previousSightingsDetails: 'Shopkeeper claims to have seen them yesterday.',
                fullDescription: narrative + " " + getRandomElement(NARRATIVE_FRAGMENTS.extras),
                audioEvidence: hasAudio ? generateMockEvidence('audio', 'desc_audio.webm') : null
            },
            location: {
                autoGps: gps,
                state: cityData.state,
                city: cityKey,
                pincode: `${getRandomInt(110000, 800000)}`,
                manualAddress: `${getRandomElement(['Sector', 'Block', 'Street'])} ${getRandomInt(1, 50)}, Near ${getRandomElement(['Market', 'Temple', 'School', 'Hospital'])}`,
                landmark: 'Near Main Road Junction',
                landmarkPhoto: Math.random() > 0.5 ? generateMockEvidence('image', 'landmark.png') : null
            },
            evidencePhotos: evidencePhotos,
            riskFactors: isHighRisk ? ['High Risk Zone', 'Suspicious Pattern'] : [],
            triageStatus: priority === 'HIGH' ? 'Escalated' : 'Pending',
            reportStatus: status,
            consent: {
                version: "1.0",
                timestamp: submissionDate.toISOString(),
                ipAddress: "127.0.0.1",
                userAgent: "Simulated Agent",
                purposes: { dataProcessing: true, locationTracking: true, mediaAccess: true, leSharing: true }
            },
            digitalSignature: "simulated_sig_" + Math.random(),
            internalNotes: hasNotes ? [{
                id: Math.random().toString(36).substring(7),
                text: "Automated system note: Pattern matched with previous alerts in this sector.",
                author: "System Bot",
                role: "System",
                timestamp: new Date().toISOString(),
                isSystemLog: true
            }] : []
        };
        
        reports.push(report);
    }
    
    return reports;
};
