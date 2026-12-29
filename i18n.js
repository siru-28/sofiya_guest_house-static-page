(function () {
  const STORAGE_KEY = "sofiya_lang_v2";

  // English -> Amharic exact dictionary (always uses "ጦራ" and "ሶፍያ እንግዳ ማረፊያ")
  const EN_TO_AM = {
    // Titles & Brand
    "Sofiya Guest House (Tora) | Affordable & Comfortable Stay":
      "ሶፍያ እንግዳ ማረፊያ (ጦራ) | ምቹ እና ተመጣጣኝ ማረፊያ",
    "Sofiya": "ሶፍያ",
    "Guest House • Tora": "እንግዳ ማረፊያ • ጦራ",
    "Sofiya Guest House": "ሶፍያ እንግዳ ማረፊያ",
    "Sofiya Guest House • Tora": "ሶፍያ እንግዳ ማረፊያ • ጦራ",

    // Top bar & Navbar
    "Northern Exit, Tora Town": "ሰሜናዊ መውጫ፣ ጦራ ከተማ",
    "Open: 24/7 Hours": "ክፍት፡ 24/7 ሰዓት",
    "500 ETB / Night": "500 ብር / ሌሊት",
    "Home": "መነሻ",
    "About": "ስለ እኛ",
    "Rooms": "ክፍሎች",
    "Photos": "ፎቶዎች",
    "Amenities": "አገልግሎቶች",
    "FAQ": "ጥያቄዎች",
    "Contact": "አድራሻ",
    "Book Now": "አሁን ይያዙ",

    // Hero
    "Top Choice in Tora Town • Only 500 ETB / Night":
      "በጦራ ከተማ ተመራጭ • በሌሊት 500 ብር ብቻ",
    "Comfortable, Clean & Peaceful Stay in Tora Town!":
      "በጦራ ከተማ ምቹ፣ ንጹህ እና ጸጥ ያለ ማረፊያ!",
    "Whether you are visiting for business, family, or travel, enjoy clean beds, 24/7 hot showers, and reliable security at our welcoming guest house.":
      "ለስራ፣ ለቤተሰብ ጉብኝት ወይም ለጉዞ ወደ ጦራ ሲመጡ ንጹህ አልጋዎች፣ 24/7 ሙቅ ሻወር እና አስተማማኝ ጥበቃ ያለው እንግዳ ማረፊያችንን ይምረጡ።",
    "Book a Room (500 ETB)": "ክፍል ይያዙ (500 ብር)",
    "Call Us Today": "ዛሬ ይደውሉልን",
    "Free Fast Wi-Fi": "ነጻ ፈጣን ዋይፋይ",
    "24/7 Security": "24/7 ጥበቃ",
    "Hot Showers": "ሙቅ ሻወር",
    "Free Parking": "ነጻ ፓርኪንግ",
    "Standard Comfortable Bedroom": "ምቹ መደበኛ መኝታ ክፍል",
    "Clean, Quiet & Restful • 1–2 Guests": "ንጹህ፣ ጸጥ ያለ • ለ1–2 እንግዶች",
    "Rest peacefully away from street noise. We focus on clean rooms and hot showers. We do not serve food, helping keep rates affordable with great local dining just steps away.":
      "ከመንገድ ጫጫታ ርቀው በሰላም ያርፉ። ትኩረታችን በንጹህ ክፍል እና ሙቅ ሻወር ላይ ነው። ምግብ ስለማናቀርብ ዋጋችን ተመጣጣኝ ሲሆን፣ ጥሩ ካፌዎችና ምግብ ቤቶች ከግቢያችን አጠገብ ይገኛሉ።",
    "Rate per night:": "የአንድ ሌሊት ዋጋ፡",
    "500 ETB": "500 ብር",
    "Reserve Now": "አሁን ያስይዙ",

    // About
    "About Us • Sofiya Guest House": "ስለ እኛ • ሶፍያ እንግዳ ማረፊያ",
    "Why Choose Sofiya Guest House?": "ለምን ሶፍያ እንግዳ ማረፊያን ይምረጡ?",
    "We are dedicated to offering honest, warm hospitality in Tora Town. We provide budget-friendly, high-quality accommodation focusing on what matters most: comfort, cleanliness, and security.":
      "በጦራ ከተማ ታማኝ እና ሞቅ ያለ መስተንግዶ ለመስጠት እንተጋለን። ዋና ትኩረታችን ምቾት፣ ንጽህና እና ደህንነት ላይ በማድረግ ተመጣጣኝ አገልግሎት እንሰጣለን።",
    "Stay connected with high-speed unlimited Wi-Fi available throughout the guest house for work, family calls, and leisure.":
      "በመላው እንግዳ ማረፊያ ላልተገደበ ስራ፣ ለቤተሰብ ጥሪ እና ለመዝናኛ የሚሆን ነጻ ፈጣን ዋይፋይ አለ።",
    "Affordable Rate (500 ETB)": "ተመጣጣኝ ዋጋ (500 ብር)",
    "Enjoy a clean, private room for only 500 Ethiopian Birr per night. Perfect value for business travelers and vacationers.":
      "ንጹህ እና የግል ክፍል በሌሊት በ500 ብር ብቻ ያግኙ። ለስራ እና ለእረፍት ተጓዦች ተስማሚ ዋጋ።",
    "Clean Water & Shower": "ንጹህ ውሃ እና ሻወር",
    "Refresh after your road trip with reliable 24/7 running water and hot shower facilities in each room.":
      "ከጉዞ በኋላ በ24/7 አስተማማኝ የውሃ አቅርቦት እና ሙቅ ሻወር ይዝናኑ።",
    "Quiet & 24/7 Security": "ጸጥ ያለ እና 24/7 ጥበቃ",
    "Gated compound protected 24 hours a day by security personnel so you and your belongings stay completely safe.":
      "እርስዎ እና ንብረትዎ ሙሉ በሙሉ እንዲጠበቁ በ24 ሰዓት የጥበቃ ሰራተኞች የሚጠበቅ የታጠረ ግቢ።",
    "Dining Note (Nearby Cafes)": "የምግብ ማሳሰቢያ (ቅርብ ካፌዎች)",
    "do not serve food": "ምግብ አናቀርብም",
    "We": "እኛ",
    ". However, great local Ethiopian restaurants, breakfast cafes, and coffee houses are just a 1-minute walk away.":
      "። ነገር ግን ጥሩ የሀገር ውስጥ ምግብ ቤቶች፣ ቁርስ ካፌዎች እና ቡና ቤቶች በ1 ደቂቃ የእግር ጉዞ ይገኛሉ።",
    "Secure Parking": "አስተማማኝ ፓርኪንግ",
    "Spacious and secure on-site parking available for your car, motorbike, or bajaj inside the gated compound.":
      "ለመኪና፣ ለሞተር ወይም ለባጃጅዎ በታጠረው ግቢ ውስጥ ሰፊ እና አስተማማኝ ነጻ የመኪና ማቆሚያ አለ።",

    // Rooms & Policies
    "Room Showcase": "የክፍል ማሳያ",
    "Clean, Quiet & Restful Rooms": "ንጹህ፣ ጸጥ ያሉ እና ምቹ ክፍሎች",
    "Quality standard rooms tailored for single guests, couples, and traveling professionals.":
      "ለነጠላ እንግዶች፣ ለጥንዶች እና ለተጓዥ ባለሙያዎች የተዘጋጁ ጥራት ያላቸው መደበኛ ክፍሎች።",
    "Go to Booking Form": "ወደ መያዣ ቅጽ ይሂዱ",
    "Standard Bedroom": "መደበኛ መኝታ ክፍል",
    "Ideal for 1 or 2 Guests • Real Room Photos":
      "ለ1 ወይም 2 እንግዶች ተስማሚ • እውነተኛ ፎቶዎች",
    "Room Amenities": "የክፍል አገልግሎቶች",
    "Available Now": "አሁን ይገኛል",
    "Free High-speed Wi-Fi (Unlimited)": "ነጻ ፈጣን ዋይፋይ (ያልተገደበ)",
    "Comfortable mattress with freshly cleaned linens":
      "ምቹ ፍራሽ ከንጹህ አንሶላዎች ጋር",
    "Private clean bathroom and hot shower": "የግል ንጹህ መታጠቢያ እና ሙቅ ሻወር",
    "24/7 electricity with phone & laptop charging outlets":
      "24/7 መብራት ከስልክና ላፕቶፕ ቻርጀር ሶኬቶች ጋር",
    "Luggage table and clothes hanger": "የሻንጣ ጠረጴዛ እና የልብስ መስቀያ",
    "Note: Food not included (great dining steps away)":
      "ማሳሰቢያ፡ ምግብ አይካተትም (ምግብ ቤቶች ከግቢው አጠገብ ናቸው)",
    "Reserve This Room": "ይህን ክፍል ያስይዙ",
    "Stay Information & Policies": "የቆይታ መረጃ እና ደንቦች",
    "Simple, Transparent Guest Policies": "ቀላል እና ግልጽ የእንግዳ መመሪያዎች",
    "Everything you need to know before arriving at Sofiya Guest House so your check-in is smooth and stress-free.":
      "ወደ ሶፍያ እንግዳ ማረፊያ ከመድረስዎ በፊት ማወቅ ያለብዎት ዋና ዋና መረጃዎች።",
    "Check-in Time": "የመግቢያ ሰዓት",
    "From 14:00 (2:00 PM)": "ከ8፡00 ሰዓት (14:00)",
    "24/7 reception for late arrivals": "ለዘገዩ እንግዶች 24/7 እንግዳ መቀበያ",
    "Check-out Time": "የመውጫ ሰዓት",
    "By 11:00 AM": "እስከ 5፡00 ሰዓት (11:00 AM)",
    "Ask staff if flexible exit is needed": "ተጨማሪ ሰዓት ከፈለጉ ሰራተኞችን ይጠይቁ",
    "Payment Method": "የክፍያ ዘዴ",
    "Pay on Arrival": "ሲደርሱ መክፈል",
    "Cash (ETB) or Telebirr accepted": "በጥሬ ገንዘብ (ETB) ወይም በቴሌብር",
    "Meals & Coffee": "ምግብ እና ቡና",
    "Room Only": "ክፍል ብቻ",
    "Cafes & restaurants 1 min walk": "ካፌና ምግብ ቤቶች 1 ደቂቃ ርቀት",
    "No advance payment required": "ቅድመ ክፍያ አያስፈልግም",
    "Questions? Call Us": "ጥያቄ አለዎት? ይደውሉ",

    // Gallery
    "Property Gallery": "የፎቶ ጋለሪ",
    "Inside Sofiya Guest House": "የሶፍያ እንግዳ ማረፊያ ፎቶዎች",
    "Take a look at our clean bedrooms, gated courtyard parking, 24/7 reception, and compound in Tora Town. Click any photo to enlarge.":
      "በጦራ ከተማ የሚገኙትን ንጹህ መኝታ ክፍሎቻችንን፣ የታጠረ ፓርኪንግ፣ 24/7 እንግዳ መቀበያ እና ግቢያችንን ይመልከቱ። ለማሳደግ ፎቶውን ይንኩ።",
    "All Photos": "ሁሉም ፎቶዎች",
    "Bedrooms": "መኝታ ክፍሎች",
    "Courtyard & Parking": "ግቢ እና ፓርኪንግ",
    "Exterior & Reception": "ውጭ እና መቀበያ",
    "Room Entrance": "የክፍል መግቢያ",
    "Guest Room View": "የመኝታ ክፍል እይታ",
    "Gated Parking": "የታጠረ ፓርኪንግ",
    "Front Exterior": "የፊት እይታ",
    "24/7 Reception": "24/7 እንግዳ መቀበያ",
    "Evening Courtyard": "የምሽት ግቢ እይታ",
    "Night Security View": "የሌሊት ጥበቃ እይታ",
    "Main Signboard": "ዋና ማስታወቂያ ሰሌዳ",

    // Amenities
    "Services & Facilities": "አገልግሎቶች እና መገልገያዎች",
    "Everything You Need for a Good Rest": "ለጥሩ እረፍት የሚያስፈልጉዎት ሁሉ",
    "Essential amenities provided for peace of mind and convenience during your stay.":
      "በቆይታዎ ወቅት ለምቾትዎ እና ለሰላምዎ የተዘጋጁ ዋና ዋና አገልግሎቶች።",
    "Free Wi-Fi": "ነጻ ዋይፋይ",
    "High-speed Internet": "ፈጣን ኢንተርኔት",
    "Water Supply": "የውሃ አቅርቦት",
    "Backup Water Reservoir": "ተጠባባቂ የውሃ ማጠራቀሚያ",
    "24/7 Power": "24/7 መብራት",
    "Device Charging": "ስልክና ላፕቶፕ መሙያ",
    "Gated Compound": "የታጠረ ግቢ",
    "Parking Lot": "ፓርኪንግ",
    "Safe On-site Space": "አስተማማኝ የግቢ ማቆሚያ",
    "Nearby Cafes": "ቅርብ ካፌዎች",
    "1-minute walk away": "1 ደቂቃ የእግር ጉዞ",
    "Local Dining": "የሀገር ውስጥ ምግብ",
    "Traditional Dishes": "ባህላዊ ምግቦች",
    "Prime Location": "ምቹ መገኛ",
    "Near Main Road": "ዋና መንገድ አጠገብ",

    // Booking Form
    "Reservation Form": "የቦታ ማስያዣ ቅጽ",
    "Book Your Stay Online": "ክፍልዎን በኦንላይን ያስይዙ",
    "Select your dates; our system calculates your stay automatically (only 500 ETB per night).":
      "ቀኖችዎን ይምረጡ፤ ሲስተሙ የቆይታዎን ዋጋ በራሱ ያሰላል (በሌሊት 500 ብር ብቻ)።",
    "Check-in Date": "የመግቢያ ቀን",
    "Please choose a valid check-in date (today or later).":
      "እባክዎ ትክክለኛ የመግቢያ ቀን ይምረጡ (ዛሬ ወይም ከዛሬ በኋላ)።",
    "Check-out Date": "የመውጫ ቀን",
    "Check-out date must be after check-in date.":
      "የመውጫ ቀን ከመግቢያ ቀን በኋላ መሆን አለበት።",
    "Guests": "እንግዶች",
    "1 Guest": "1 እንግዳ",
    "2 Guests": "2 እንግዶች",
    "Room Type": "የክፍል ዓይነት",
    "Standard Room - 500 ETB/Night": "መደበኛ ክፍል - 500 ብር/ሌሊት",
    "Full Name": "ሙሉ ስም",
    "Please enter your full name (at least 2 characters).":
      "እባክዎ ሙሉ ስምዎን ያስገቡ (ቢያንስ 2 ፊደላት)።",
    "Phone Number": "ስልክ ቁጥር",
    "Please enter a valid Ethiopian phone number (e.g. 09XX XXX XXX).":
      "እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ (ለምሳሌ 09XX XXX XXX)።",
    "Special Requests or Arrival Time (Optional)":
      "ልዩ ጥያቄ ወይም የሚደርሱበት ሰዓት (አማራጭ)",
    "Total Nights:": "ጠቅላላ ሌሊቶች፡",
    "Rate per Night:": "የአንድ ሌሊት ዋጋ፡",
    "High-Speed Wi-Fi:": "ፈጣን ዋይፋይ፡",
    "Free & Unlimited": "ነጻ እና ያልተገደበ",
    "Breakfast Service:": "የቁርስ አገልግሎት፡",
    "No Food Service": "ምግብ አናቀርብም",
    "Total Amount Due:": "ጠቅላላ የሚከፈል፡",
    "Confirm Room & Get Booking Voucher": "ክፍሉን አረጋግጥና ደረሰኝ አግኝ",
    "Confirming your reservation...": "ቦታ ማስያዝዎ እየተረጋገጠ ነው...",
    "Pay upon arrival in person via Cash or Telebirr":
      "ሲደርሱ በጥሬ ገንዘብ ወይም በቴሌብር ይክፈሉ",
    "Cash or Telebirr at reception": "ሲደርሱ በጥሬ ገንዘብ ወይም ቴሌብር",
    "Pay Online Now (Chapa)": "በኦንላይን አሁን ይክፈሉ (Chapa)",
    "Telebirr, CBE Birr & Banks": "ቴሌብር፣ ሲቢኢ ብር እና ባንኮች",

    // FAQ
    "Guest FAQ": "ተደጋግመው የሚጠየቁ ጥያቄዎች",
    "Common Questions Answered": "የተለመዱ ጥያቄዎች መልሶች",
    "Quick answers about payment, late arrivals, parking, and dining near Sofiya Guest House.":
      "ስለ ክፍያ፣ ምሽት መድረስ፣ ፓርኪንግ እና ከሶፍያ እንግዳ ማረፊያ አጠገብ ስላሉ ምግብ ቤቶች ፈጣን መልሶች።",
    "Do I need to pay online before arriving?":
      "ከመድረሴ በፊት በኦንላይን መክፈል አለብኝ?",
    "No prepayment is required. Book online to receive your reference voucher, then pay 500 ETB per night in person upon arrival using Cash or Telebirr.":
      "ምንም ቅድመ ክፍያ አያስፈልግም። በኦንላይን አስይዘው የመለያ ደረሰኝዎን ይያዙ፤ ሲደርሱ በሌሊት 500 ብር በጥሬ ገንዘብ ወይም በቴሌብር ይክፈሉ።",
    "What if I arrive late at night in Tora Town?":
      "ወደ ጦራ ከተማ ምሽት ብደርስስ?",
    "Is parking safe for cars, motorbikes, or bajajs?":
      "ለመኪና፣ ለሞተር እና ለባጃጅ አስተማማኝ ፓርኪንግ አለ?",
    "Yes. We have spacious free parking directly inside our gated compound with 24-hour security personnel on site.":
      "አዎ። በ24 ሰዓት የጥበቃ ሰራተኞች በሚጠበቀው የታጠረ ግቢያችን ውስጥ ሰፊ ነጻ ፓርኪንግ አለ።",
    "Why is food not served inside the guest house?":
      "በእንግዳ ማረፊያው ውስጥ ምግብ ለምን አይቀርብም?",
    "Focusing purely on clean rooms, hot showers, and Wi-Fi lets us keep our rate at 500 ETB/night. Traditional Ethiopian restaurants, fresh juice bars, and coffee houses are just a 1-minute walk from our gate.":
      "ትኩረታችንን ንጹህ ክፍሎች፣ ሙቅ ሻወር እና ዋይፋይ ላይ ብቻ ማድረጋችን ዋጋችንን በሌሊት 500 ብር እንድናደርግ ረድቶናል። ባህላዊ ምግብ ቤቶች፣ ጁስ እና ቡና ቤቶች ከግቢያችን በ1 ደቂቃ ርቀት ይገኛሉ።",

    // Contact & Map
    "Location & Contact": "መገኛ እና አድራሻ",
    "Where to Find Us": "የት ያገኙናል",
    "Conveniently located at the Northern Exit along the main highway in Tora Town. Call us anytime for directions or assistance.":
      "በጦራ ከተማ ሰሜናዊ መውጫ ዋናው አስፋልት ዳር ይገኛል። ለአቅጣጫ ወይም እገዛ በማንኛውም ሰዓት ይደውሉልን።",
    "Sofiya Guest House Details": "የሶፍያ እንግዳ ማረፊያ መረጃ",
    "Address": "አድራሻ",
    "Northern Exit, Main Highway, Tora Town, Central Ethiopia":
      "ሰሜናዊ መውጫ፣ ዋና አስፋልት፣ ጦራ ከተማ፣ ማዕከላዊ ኢትዮጵያ",
    "Phone Numbers": "ስልክ ቁጥሮች",
    "Reception Hours": "የስራ ሰዓት",
    "Open 24/7 for Check-in & Inquiries": "24/7 ለመግቢያ እና ለመረጃ ክፍት ነው",
    "Message Us Directly:": "በቀጥታ ያግኙን፡",
    "Telegram": "ቴሌግራም",
    "WhatsApp": "ዋትስአፕ",
    "Call Now": "አሁን ይደውሉ",
    "Tora Town Map & Directions": "የጦራ ከተማ ካርታ እና አቅጣጫዎች",
    "Northern Exit • Main Highway • Tora, Ethiopia":
      "ሰሜናዊ መውጫ • ዋና አስፋልት • ጦራ፣ ኢትዮጵያ",
    "Northern Exit": "ሰሜናዊ መውጫ",
    "Head toward the": "ወደ",
    "in Tora Town or call us when you arrive at the bus station.":
      "(ጦራ ከተማ) ይምጡ ወይም አውቶቡስ ጣቢያ ሲደርሱ ይደውሉልን።",
    "Call for Directions": "ለአቅጣጫ ይደውሉ",
    "Get Directions": "አቅጣጫ ያግኙ",

    // Footer & Mobile Bar
    "Comfortable, clean, and restful lodging in Tora Town. High security, hot showers, and caring service for only 500 ETB.":
      "በጦራ ከተማ ምቹ፣ ንጹህ እና ጸጥ ያለ ማረፊያ። ከፍተኛ ጥበቃ፣ ሙቅ ሻወር እና እንክብካቤ በ500 ብር ብቻ።",
    "© 2026 Sofiya Guest House (Tora Town). All rights reserved.":
      "© 2026 ሶፍያ እንግዳ ማረፊያ (ጦራ ከተማ)። መብቱ በህግ የተጠበቀ ነው።",
    "Staff Portal": "የሰራተኞች መግቢያ",
    "Call Us": "ይደውሉ",
    "Book • 500 ETB": "ይያዙ • 500 ብር",
  };

  const PLACEHOLDER_EN_TO_AM = {
    "e.g. Kasahun Bekele": "ለምሳሌ ካሳሁን በቀለ",
    "Let us know your expected arrival time or special requirements...":
      "የሚደርሱበትን ሰዓት ወይም ልዩ ፍላጎትዎን እዚህ ይጻፉ...",
  };

  // Preserve original English text nodes once
  const trackedNodes = [];
  const trackedPlaceholders = [];
  const originalTitle = document.title;

  function collectTextNodes() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName;
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "CODE") {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest(".notranslate")) {
            return NodeFilter.FILTER_REJECT;
          }
          const raw = node.nodeValue || "";
          const norm = raw.replace(/\s+/g, " ").trim();
          if (!norm || !EN_TO_AM[norm]) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    let current;
    while ((current = walker.nextNode())) {
      const raw = current.nodeValue;
      const norm = raw.replace(/\s+/g, " ").trim();
      const leading = raw.match(/^\s*/)[0];
      const trailing = raw.match(/\s*$/)[0];
      trackedNodes.push({ node: current, en: raw, norm, leading, trailing });
    }

    document.querySelectorAll("input[placeholder], textarea[placeholder]").forEach((el) => {
      const ph = el.getAttribute("placeholder");
      if (ph && PLACEHOLDER_EN_TO_AM[ph]) {
        trackedPlaceholders.push({ el, en: ph, am: PLACEHOLDER_EN_TO_AM[ph] });
      }
    });
  }

  function applyLanguage(lang) {
    const isAm = lang === "am";
    document.documentElement.lang = isAm ? "am" : "en";
    // Prevent Chrome auto-translate from corrupting "ጦራ" into "ቶራ"
    document.documentElement.setAttribute("translate", isAm ? "no" : "yes");
    document.body.classList.toggle("notranslate", isAm);

    document.title = isAm && EN_TO_AM[originalTitle] ? EN_TO_AM[originalTitle] : originalTitle;

    trackedNodes.forEach(({ node, en, norm, leading, trailing }) => {
      if (isAm) {
        node.nodeValue = `${leading}${EN_TO_AM[norm]}${trailing}`;
      } else {
        node.nodeValue = en;
      }
    });

    trackedPlaceholders.forEach(({ el, en, am }) => {
      el.setAttribute("placeholder", isAm ? am : en);
    });

    document.querySelectorAll(".lang-switch .lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });

    localStorage.setItem(STORAGE_KEY, lang);
    window.dispatchEvent(new CustomEvent("sofiya:langchange", { detail: { lang } }));
  }

  window.SofiyaI18n = {
    getLang: () => document.documentElement.lang || "en",
    setLang: applyLanguage,
  };

  document.addEventListener("DOMContentLoaded", () => {
    collectTextNodes();

    document.querySelectorAll(".lang-switch .lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguage(btn.dataset.lang || "en");
      });
    });

    const saved = localStorage.getItem(STORAGE_KEY);
    const initialLang = saved === "am" || saved === "en" ? saved : "en";
    applyLanguage(initialLang);
  });
})();
