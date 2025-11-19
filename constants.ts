
export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry"
];

export const STATE_CITY_MAP: { [key: string]: string[] } = {
    "Andaman and Nicobar Islands": ["Port Blair", "Diglipur", "Mayabunder", "Rangat"],
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Kurnool", "Rajahmundry", "Tirupati"],
    "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Tawang", "Pasighat"],
    "Assam": ["Guwahati", "Dibrugarh", "Silchar", "Jorhat", "Tezpur"],
    "Bihar": ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia"],
    "Chandigarh": ["Chandigarh"],
    "Chhattisgarh": ["Raipur", "Bhilai", "Bilaspur", "Korba", "Durg"],
    "Dadra and Nagar Haveli and Daman and Diu": ["Daman", "Diu", "Silvassa"],
    "Delhi": ["New Delhi", "North Delhi", "South Delhi", "East Delhi", "West Delhi"],
    "Goa": ["Panaji", "Margao", "Vasco da Gama", "Mapusa"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar"],
    "Haryana": ["Faridabad", "Gurugram", "Panipat", "Ambala", "Hisar"],
    "Himachal Pradesh": ["Shimla", "Manali", "Dharamshala", "Solan", "Kullu"],
    "Jammu and Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla"],
    "Jharkhand": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro Steel City"],
    "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi-Dharwad", "Belagavi"],
    "Kerala": ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam"],
    "Ladakh": ["Leh", "Kargil"],
    "Lakshadweep": ["Kavaratti", "Agatti", "Minicoy"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain"],
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad"],
    "Manipur": ["Imphal", "Churachandpur", "Thoubal"],
    "Meghalaya": ["Shillong", "Tura", "Jowai"],
    "Mizoram": ["Aizawl", "Lunglei", "Champhai"],
    "Nagaland": ["Kohima", "Dimapur", "Mokokchung"],
    "Odisha": ["Bhubaneswar", "Cuttack", "Rourkela", "Puri", "Sambalpur"],
    "Puducherry": ["Puducherry", "Karaikal", "Mahe", "Yanam"],
    "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Bikaner"],
    "Sikkim": ["Gangtok", "Namchi", "Gyalshing", "Mangan"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
    "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam"],
    "Tripura": ["Agartala", "Udaipur", "Dharmanagar"],
    "Uttar Pradesh": ["Lucknow", "Kanpur", "Ghaziabad", "Agra", "Varanasi", "Meerut", "Prayagraj"],
    "Uttarakhand": ["Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rishikesh"],
    "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri"]
};

export const HIGH_RISK_PINCODES: string[] = [
    "193101", "193301", "181201", "143601", "152024", 
    "334001", "345001", "734001", "735101",
    "110001", "400001", "700001", "600001",
];

// Coordinates for Intelligence Map
export const HIGH_RISK_ZONES = [
    // Border Areas
    { name: "Wagah Border (Punjab)", lat: 31.604, lng: 74.576, radius: 20000, type: 'BORDER' },
    { name: "Rann of Kutch (Gujarat)", lat: 24.0, lng: 70.0, radius: 50000, type: 'BORDER' },
    { name: "Barmer Sector (Rajasthan)", lat: 25.75, lng: 71.41, radius: 40000, type: 'BORDER' },
    { name: "Chicken's Neck (Siliguri)", lat: 26.727, lng: 88.395, radius: 15000, type: 'BORDER' },
    { name: "Uri Sector (J&K)", lat: 34.08, lng: 74.03, radius: 15000, type: 'BORDER' },
    { name: "Moreh (Manipur)", lat: 24.25, lng: 94.30, radius: 10000, type: 'BORDER' },
    
    // Major Cities (High Density/Critical)
    { name: "Delhi NCR", lat: 28.6139, lng: 77.2090, radius: 15000, type: 'CITY' },
    { name: "Mumbai", lat: 19.0760, lng: 72.8777, radius: 15000, type: 'CITY' },
    { name: "Bangalore", lat: 12.9716, lng: 77.5946, radius: 12000, type: 'CITY' },
    { name: "Hyderabad", lat: 17.3850, lng: 78.4867, radius: 12000, type: 'CITY' },
    { name: "Kolkata", lat: 22.5726, lng: 88.3639, radius: 12000, type: 'CITY' },
    { name: "Chennai", lat: 13.0827, lng: 80.2707, radius: 12000, type: 'CITY' },
];

export const LIGHTING_CONDITIONS = [
    "Daylight", "Night (Streetlights)", "Night (Pitch Black)", "Dusk/Dawn", "Indoors (Well Lit)", "Indoors (Dim)"
];

export const WEATHER_CONDITIONS = [
    "Clear", "Sunny", "Rainy", "Cloudy", "Foggy", "Stormy", "Windy"
];

export const SUSPECT_BEHAVIORS = [
    "Calm", "Angry", "Nervous", "Drunk", "Scared", "Quiet", "Aggressive", "Confused", "Suspicious", "Avoiding Eye Contact"
];

export const VEHICLE_TYPES = [
    "None", "Car", "Motorcycle/Bike", "Scooter", "Auto Rickshaw", "Bus", "Truck", "Bicycle"
];

export const BUILD_TYPES = [
    "Slim", "Average", "Athletic", "Heavy/Stocky", "Obese"
];

export const WEIGHT_RANGES = [
    "Under 50kg", "50-60kg", "60-70kg", "70-80kg", "80-90kg", "90-100kg", "100kg+"
];

export const SKIN_COLORS = [
    "Fair", "Wheatish", "Dark", "Very Dark", "Albino", "Not sure"
];

export const FACIAL_HAIR_TYPES = [
    "None / Clean Shaven", "Stubble", "Mustache Only", "Goatee", "Full Beard", "Long Beard", "Sideburns", "Not sure"
];

export const CRITICAL_KEYWORDS = [
    "shooter", "murder", "hostage", "kidnap", "rape",
    "bomb", "terrorist", "wanted", "suspicious package", "robbery", "riot",
    "vip", "explosive", "gun", "weapon", "attack"
];

export const LANGUAGES = [
    "English", "Hindi", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", 
    "Kannada", "Malayalam", "Punjabi", "Urdu"
];
