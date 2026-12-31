"""What can happen in the society "Dhamaka Heights", and the true safety rules for each kind of trouble.

The AI writes the story, but never the safety advice: the three rules a video teaches, the phone number, the correct
choice in the comment question and what the wrong move is all come from this file. They were checked by hand on
25 Dec 2026 (sources next to each one), so a video can be funny and still never teach something dangerous.

Each rule is (spoken words in Devanagari, the same words in Roman letters, the short card on screen, an emoji).
"kind" names match the scenes the studio can draw (studio/daily.js)."""

# who can be in a story: name, he/she, and the way they are (always the same, so viewers get to know them)
PEOPLE = {
    "papa": ("Papa", "m", "about 48, bald, big moustache, vest and lungi; thinks he can fix everything himself and "
                          "saves every rupee; loud, stubborn, lovable"),
    "mummy": ("Mummy", "f", "about 44; sharp taunts, notices everything, always right in the end"),
    "kabir": ("Kabir", "m", "about 14; phone-mad, lazy, cheeky, scared of everything at night"),
    "pooja": ("Pooja", "f", "about 20, college student; quick, bold, cannot believe her family"),
    "zoya": ("Zoya", "f", "about 18, the neighbours' daughter with big pink glasses; reads everything, calm and bossy"),
    "diya": ("Diya", "f", "about 17, Kabir's cousin; sporty, sarcastic, fast"),
    "aunty": ("Aunty", "f", "about 50, the neighbour in hair rollers; gossip, drama, wants to be in every matter"),
    "dadi": ("Dadi", "f", "about 72; sweet face, savage one-liners, trusts old home remedies"),
    "guard": ("Guard bhaiya", "m", "about 40, the society's guard; sleepy, over-dramatic, salutes everyone"),
    "courier": ("Delivery bhaiya", "m", "about 28; a stranger with a parcel, too friendly"),
    "fraud": ("Nakli officer", "m", "a scammer in a fake uniform on a video call; barks orders, panics when questioned"),
    "chor": ("Lamba", "m", "a clumsy thief outside the door in a striped shirt; whispers, brags, gets scared"),
}
# a different free voice for each (checked by ear in the 24 Dec 2026 demo: the first six)
VOICES = {"papa": "Algenib", "pooja": "Leda", "kabir": "Puck", "mummy": "Gacrux", "aunty": "Pulcherrima",
          "chor": "Fenrir", "zoya": "Aoede", "diya": "Autonoe", "guard": "Charon", "courier": "Sadachbia",
          "fraud": "Orus", "dadi": "Vindemiatrix"}
SMART = ("zoya", "pooja", "diya", "mummy", "dadi", "kabir")  # who can be the one who knows what to do

CALL_112 = ("एक सौ बारह", "112")
OPENERS = (("सच बताना, आप पहले क्या करते?", "Sach batana, aap pehle kya karte?"),
           ("आप होते तो क्या करते?", "Aap hote toh kya karte?"),
           ("अब आपकी बारी! आप क्या करते?", "Ab aapki baari! Aap kya karte?"),
           ("जल्दी बताओ, आपका जवाब क्या है?", "Jaldi batao, aapka jawab kya hai?"))
REMEMBER = (("याद रखना!", "Yaad rakhna!"), ("तीन बातें याद रखो!", "Teen baatein yaad rakho!"),
            ("घर में सबको बता देना!", "Ghar mein sabko bata dena!"), ("ये कभी मत भूलना!", "Yeh kabhi mat bhoolna!"))

DANGERS = {
    # citizennest.com/guide/lpg-gas-leak-complaint-safety, pmuy.gov.in/Safety_Pledge
    "gas": {
        "trouble": "LPG gas is leaking from the cylinder in the kitchen and the smell fills the room",
        "wrong": "reaches for the fan switch or a lighter to find the leak: one spark can blow the kitchen up",
        "fix": "closes the cylinder's regulator by hand, then everyone opens windows and goes outside",
        "seeds": ("the smell is blamed on somebody's cooking or socks first", "guests are about to arrive",
                  "somebody wants to light an agarbatti to hide the smell", "tea has been 'boiling' on an unlit stove"),
        "rules": (("स्विच मत छुओ!", "Switch mat chhuo!", "SWITCH MAT CHHUO", "✋"),
                  ("रेगुलेटर बंद करो, खिड़की खोलो!", "Regulator band karo, khidki kholo!", "REGULATOR BAND, KHIDKI KHOLO", "🪟"),
                  ("बाहर जाकर उन्नीस सौ छह मिलाओ!", "Bahar jaakar 1906 milao!", "BAHAR SE 1906 MILAO", "📞")),
        "options": (("PANKHA CHALU", "पंखा चालू", "Pankha chalu"), ("KHIDKI KHOLO", "खिड़की खोलोगे", "khidki khologe")),
        "tags": ("gas leak hone par kya kare", "lpg gas safety hindi", "gas cylinder leak"),
        "hashtags": ("#GasSafety", "#SafetyTips"), "place": "the kitchen",
    },
    # westsussex.gov.uk kitchen safety
    "fire": {
        "trouble": "the oil in the kadhai on the stove has caught fire and the flames are growing",
        "wrong": "runs up with a bucket of water: water on burning oil makes a fireball",
        "fix": "turns the gas off and slides a big lid over the kadhai so the fire has no air",
        "seeds": ("pakode for the first rain", "a phone call that made someone forget the stove",
                  "a cooking reel being filmed", "midnight hunger and secret french fries"),
        "rules": (("तेल की आग पर पानी कभी नहीं!", "Tel ki aag par paani kabhi nahi!", "PAANI KABHI NAHI", "🚫"),
                  ("गैस बंद करो, ढक्कन से ढक दो!", "Gas band karo, dhakkan se dhak do!", "GAS BAND, DHAKKAN DHAKO", "🍳"),
                  ("आग बढ़े तो बाहर भागो, एक सौ एक मिलाओ!", "Aag badhe toh bahar bhaago, 101 milao!", "BADHE TOH BAHAR, 101", "🚒")),
        "options": (("PAANI", "पानी डालोगे", "Paani daaloge"), ("DHAKKAN", "ढक्कन रखोगे", "dhakkan rakhoge")),
        "tags": ("tel ki aag kaise bujhaye", "kitchen fire safety hindi", "kitchen mein aag"),
        "hashtags": ("#FireSafety", "#SafetyTips"), "place": "the kitchen",
    },
    "cooker": {
        "trouble": "the pressure cooker on the stove is shaking and screaming and its whistle is stuck",
        "wrong": "tries to pull the lid open by force while it is full of steam",
        "fix": "turns the gas off from the side and makes everyone step back until it cools on its own",
        "seeds": ("rajma for guests who are already at the door", "somebody lost count of the whistles",
                  "papa is cooking for the first time to prove a point", "a bet about who cooks better"),
        "rules": (("पहले गैस बंद करो!", "Pehle gas band karo!", "PEHLE GAS BAND", "🔥"),
                  ("ढक्कन ज़बरदस्ती मत खोलो!", "Dhakkan zabardasti mat kholo!", "ZABARDASTI MAT KHOLO", "✋"),
                  ("ठंडा होने दो, भाप खुद निकलेगी!", "Thanda hone do, bhaap khud niklegi!", "THANDA HONE DO", "💨")),
        "options": (("DHAKKAN KHOLO", "ढक्कन खोलोगे", "Dhakkan khologe"), ("GAS BAND", "गैस बंद करोगे", "gas band karoge")),
        "tags": ("pressure cooker safety hindi", "cooker ki seeti", "cooker blast se kaise bache"),
        "hashtags": ("#KitchenSafety", "#SafetyTips"), "place": "the kitchen",
    },
    # ifixit.com/Wiki/What_to_do_with_a_swollen_battery
    "phoneheat": {
        "trouble": "a phone charging under a pillow on the sofa has swollen, is burning hot and starts to smoke",
        "wrong": "grabs the hot phone with bare hands to save the game, the reel or the chat",
        "fix": "switches off and pulls the charger at the wall socket and keeps everyone away from the phone",
        "seeds": ("one last level of a game", "a cheap charger someone is proud of", "phone at 1% before an important call",
                  "sleeping with the phone under the pillow every night"),
        "rules": (("तकिये के नीचे चार्ज मत करो!", "Takiye ke neeche charge mat karo!", "TAKIYE KE NEECHE NAHI", "🛏️"),
                  ("फोन फूले तो सॉकेट से चार्जर निकालो!", "Phone phoole toh socket se charger nikalo!", "SOCKET SE CHARGER NIKALO", "🔌"),
                  ("उसे छुओ मत, दूर रहो!", "Use chhuo mat, door raho!", "CHHUO MAT, DOOR RAHO", "✋")),
        "options": (("PHONE PAKDO", "फोन पकड़ोगे", "Phone pakdoge"), ("CHARGER NIKALO", "चार्जर निकालोगे", "charger nikaloge")),
        "tags": ("phone garam kyu hota hai", "phone battery phool gayi", "mobile charging safety hindi"),
        "hashtags": ("#PhoneSafety", "#SafetyTips"), "place": "the hall",
    },
    # pmc.ncbi.nlm.nih.gov/articles/PMC5848400
    "heater": {
        "trouble": "on a freezing night the family is warming up around a burning coal angeethi with every window shut, "
                   "and everybody is getting a headache and feeling sleepy",
        "wrong": "shuts the last window tight so the warmth does not escape: invisible gas from the coal can kill",
        "fix": "throws the window open and sends everyone out into fresh air",
        "seeds": ("papa refuses to buy a heater", "a competition to stay under the blanket", "power cut on the coldest night",
                  "everyone yawns and nobody knows why"),
        "rules": (("बंद कमरे में अंगीठी कभी नहीं!", "Band kamre mein angeethi kabhi nahi!", "BAND KAMRE MEIN NAHI", "🚫"),
                  ("सिर घूमे तो तुरंत बाहर जाओ!", "Sir ghoome toh turant bahar jao!", "SIR GHOOME? BAHAR JAO", "🚪"),
                  ("खिड़की हमेशा खुली रखो!", "Khidki hamesha khuli rakho!", "KHIDKI KHULI RAKHO", "🪟")),
        "options": (("KHIDKI BAND", "खिड़की बंद", "Khidki band"), ("KHIDKI KHULI", "खिड़की खुली", "khidki khuli")),
        "tags": ("angeethi se khatra", "sardi mein angeethi band kamre mein", "carbon monoxide hindi"),
        "hashtags": ("#WinterSafety", "#SafetyTips"), "place": "the hall at night",
    },
    # deccanherald.com what to do if you spot a snake
    "snake": {
        "trouble": "a big snake is sitting on the carpet in the middle of the hall with its hood up",
        "wrong": "goes at it with a broom to be a hero",
        "fix": "backs everyone away slowly and gets them out of the room without making a noise",
        "seeds": ("somebody thinks it is a rubber toy", "it came in with the plants", "somebody thinks it is a belt or a pipe",
                  "somebody wants a selfie with it"),
        "rules": (("सांप को मारो मत, दूर रहो!", "Saanp ko maaro mat, door raho!", "MAARO MAT, DOOR RAHO", "🐍"),
                  ("धीरे से बाहर निकलो, दरवाज़ा बंद करो!", "Dheere se bahar niklo, darwaza band karo!", "BAHAR NIKLO, DARWAZA BAND", "🚪"),
                  ("वन विभाग को फोन करो!", "Van vibhag ko phone karo!", "VAN VIBHAG KO CALL", "📞")),
        "options": (("JHAADU MAARO", "झाड़ू मारोगे", "Jhaadu maaroge"), ("DOOR RAHO", "दूर रहोगे", "door rahoge")),
        "tags": ("ghar mein saanp aa jaye to kya kare", "snake safety hindi", "saanp comedy"),
        "hashtags": ("#SnakeSafety", "#SafetyTips"), "place": "the hall",
    },
    "shock": {
        "trouble": "there is water on the floor around the fridge and the fridge is sparking and giving shocks",
        "wrong": "reaches for the fridge door with wet hands",
        "fix": "switches off the main switch on the wall before anybody touches anything",
        "seeds": ("everyone wants the last ice cream before it melts", "somebody mopped with half a bucket of water",
                  "somebody says it is only a small tickle", "a cold drink bet"),
        "rules": (("गीले हाथ से कुछ मत छुओ!", "Geele haath se kuch mat chhuo!", "GEELE HAATH SE NAHI", "💧"),
                  ("पहले मेन स्विच बंद करो!", "Pehle main switch band karo!", "PEHLE MAIN SWITCH BAND", "⚡"),
                  ("फिर इलेक्ट्रीशियन को बुलाओ!", "Phir electrician ko bulao!", "ELECTRICIAN BULAO", "🔧")),
        "options": (("FRIDGE KHOLO", "फ्रिज खोलोगे", "Fridge khologe"), ("MAIN SWITCH", "मेन स्विच बंद", "main switch band")),
        "tags": ("current lagne par kya kare", "bijli safety hindi", "fridge mein current"),
        "hashtags": ("#ElectricSafety", "#SafetyTips"), "place": "the hall, next to the fridge",
    },
    # seismo.gov.in/dos-and-donts, nidm.gov.in Do's and Don'ts
    "quake": {
        "trouble": "an earthquake: the floor, the lamp and the whole flat are shaking and bits fall from the ceiling",
        "wrong": "runs for the door and the lift while everything is still shaking",
        "fix": "gets everyone under the strong wooden table, holding on until the shaking stops",
        "seeds": ("everyone blames papa's dancing or snoring first", "they think it is the neighbour's drilling",
                  "someone wants to save the TV first", "someone goes live on video instead of hiding"),
        "rules": (("भागो मत, मज़बूत टेबल के नीचे छुपो!", "Bhaago mat, mazboot table ke neeche chhupo!", "TABLE KE NEECHE", "🪑"),
                  ("सिर ढको, टेबल पकड़े रहो!", "Sir dhako, table pakde raho!", "SIR DHAKO, PAKDE RAHO", "🤲"),
                  ("रुकने के बाद सीढ़ी से निकलो, लिफ्ट नहीं!", "Rukne ke baad seedhi se niklo, lift nahi!", "SEEDHI SE, LIFT NAHI", "🚷")),
        "options": (("BAHAR BHAAGO", "बाहर भागोगे", "Bahar bhaagoge"), ("TABLE KE NEECHE", "टेबल के नीचे", "table ke neeche")),
        "tags": ("bhukamp aane par kya kare", "earthquake safety hindi", "bhukamp comedy"),
        "hashtags": ("#EarthquakeSafety", "#SafetyTips"), "place": "the hall",
    },
    # pib.gov.in PRID=2020570, theprint.in Indian Cyber Crime Coordination Centre
    "scam": {
        "trouble": "a fake officer on a video call says a member of the family is under 'digital arrest' and must stay on "
                   "the call and send money",
        "wrong": "obeys, shuts the door and gets the bank card ready",
        "fix": "takes the phone, asks one simple question the fake officer cannot answer, and cuts the call",
        "seeds": ("the 'crime' is something silly like a parcel of papad", "the fake officer's own mother interrupts his call",
                  "somebody offers the fake officer tea on video", "the fake uniform has a funny mistake"),
        "extra": "fraud",
        "rules": (("पुलिस वीडियो कॉल पर गिरफ्तार नहीं करती!", "Police video call par giraftaar nahi karti!", "VIDEO CALL PE ARREST NAHI", "👮"),
                  ("कॉल काटो, पैसे मत भेजो!", "Call kaato, paise mat bhejo!", "CALL KAATO, PAISE NAHI", "📵"),
                  ("उन्नीस सौ तीस पर शिकायत करो!", "1930 par shikayat karo!", "1930 PAR SHIKAYAT", "📞")),
        "options": (("PAISE BHEJO", "पैसे भेजोगे", "Paise bhejoge"), ("CALL KAATO", "कॉल काटोगे", "call kaatoge")),
        "tags": ("digital arrest scam hindi", "fake police call", "online fraud se kaise bache"),
        "hashtags": ("#DigitalArrest", "#ScamAlert"), "place": "the hall, with the caller filling a phone screen",
    },
    "otp": {
        "trouble": "a stranger with a parcel nobody ordered stands at the open flat door and wants an OTP to 'cancel' it",
        "wrong": "happily starts reading the OTP out from the phone",
        "fix": "stops the reading in the middle, says no to the stranger and sends him away",
        "seeds": ("everyone suspects somebody of secret shopping", "the parcel is suspiciously light",
                  "the stranger knows only half of the name", "the stranger praises papa too much"),
        "extra": "courier",
        "rules": (("ओटीपी किसी को मत बताओ!", "OTP kisi ko mat batao!", "OTP KISI KO NAHI", "🔒"),
                  ("जो मंगाया नहीं, वो मत लो!", "Jo mangaya nahi, woh mat lo!", "MANGAYA NAHI? MAT LO", "📦"),
                  ("पैसे कटे तो उन्नीस सौ तीस मिलाओ!", "Paise kate toh 1930 milao!", "PAISE KATE? 1930", "📞")),
        "options": (("OTP DE DO", "ओटीपी दोगे", "OTP doge"), ("MANA KARO", "मना करोगे", "mana karoge")),
        "tags": ("otp fraud hindi", "fake delivery boy scam", "parcel scam"),
        "hashtags": ("#OTPFraud", "#ScamAlert"), "place": "the flat's front door",
    },
    "door": {
        "trouble": "late at night somebody knocks and rattles the door handle, and two clumsy thieves are outside",
        "wrong": "walks up to open the door without checking who it is",
        "fix": "slides the bolt shut quietly, so the thieves outside hear that somebody is awake",
        "seeds": ("the thieves pretend to be from the light department", "the thieves pretend to be a relative nobody knows",
                  "someone is sure it is the pizza", "the thieves argue with each other loudly"),
        "extra": "chor",
        "rules": (("रात में बिना देखे दरवाज़ा मत खोलो!", "Raat mein bina dekhe darwaza mat kholo!", "BINA DEKHE MAT KHOLO", "🚪"),
                  ("कुंडी लगाओ, नाम पूछो!", "Kundi lagao, naam poochho!", "KUNDI LAGAO, NAAM POOCHHO", "🔐"),
                  ("शक हो तो एक सौ बारह मिलाओ!", "Shak ho toh 112 milao!", "SHAK HO? 112", "📞")),
        "options": (("DARWAZA KHOLO", "दरवाज़ा खोलोगे", "Darwaza khologe"), ("112 MILAO", "एक सौ बारह मिलाओगे", "112 milaoge")),
        "tags": ("raat ko darwaza khatkhataya", "chor aa gaya comedy", "home safety hindi"),
        "hashtags": ("#HomeSafety", "#SafetyTips"), "place": "the hall at night, with the thieves outside the door",
    },
    # sng.org.uk what to do if someone is stuck in a lift
    "lift": {
        "trouble": "the society's lift has stopped between two floors, the light flickers and people are stuck inside",
        "wrong": "jumps up and down and tries to force the doors open to climb out",
        "fix": "presses the alarm button and makes everyone stand calmly until help comes",
        "seeds": ("someone needs the toilet badly", "someone is late for a wedding with a heavy gift",
                  "someone ate too many beans", "the people inside had a fight that morning"),
        "extra": "guard",
        "rules": (("दरवाज़ा ज़बरदस्ती मत खोलो!", "Darwaza zabardasti mat kholo!", "ZABARDASTI MAT KHOLO", "✋"),
                  ("अलार्म बटन दबाओ!", "Alarm button dabao!", "ALARM DABAO", "🔔"),
                  ("शांत रहो, मदद का इंतज़ार करो!", "Shaant raho, madad ka intezaar karo!", "SHAANT RAHO, RUKO", "🧘")),
        "options": (("DARWAZA KHEENCHO", "दरवाज़ा खींचोगे", "Darwaza kheenchoge"), ("ALARM DABAO", "अलार्म दबाओगे", "alarm dabaoge")),
        "tags": ("lift mein phas gaye to kya kare", "lift safety hindi", "lift comedy"),
        "hashtags": ("#LiftSafety", "#SafetyTips"), "place": "inside the lift",
    },
    "smoke": {
        "trouble": "boxes are burning in the building's corridor and black smoke fills it, right in front of the lift",
        "wrong": "presses the lift button to get down fast: a lift can stop in the middle of a fire",
        "fix": "leads everyone away bent low under the smoke with cloth over the nose, to the stairs",
        "seeds": ("someone goes back for the TV remote", "everyone first thinks somebody burnt the roti",
                  "someone carries the strangest thing to save", "someone is still in face pack and towel"),
        "rules": (("आग में लिफ्ट कभी नहीं, सीढ़ी लो!", "Aag mein lift kabhi nahi, seedhi lo!", "LIFT NAHI, SEEDHI LO", "🚷"),
                  ("नीचे झुको, नाक पर गीला कपड़ा!", "Neeche jhuko, naak par geela kapda!", "NEECHE JHUKO", "😷"),
                  ("बाहर जाकर एक सौ एक मिलाओ!", "Bahar jaakar 101 milao!", "BAHAR SE 101", "🚒")),
        "options": (("LIFT", "लिफ्ट लोगे", "Lift loge"), ("SEEDHI", "सीढ़ी लोगे", "seedhi loge")),
        "tags": ("building mein aag lage to kya kare", "fire safety hindi", "aag lagne par lift"),
        "hashtags": ("#FireSafety", "#SafetyTips"), "place": "the building's corridor",
    },
}

# Pure comedy around one thing on the table; no rules to teach, only a fight and a vote
COMEDY = {
    "samosa": {
        "trouble": "one last samosa is left on the plate and everybody in the house wants it",
        "wrong": "sneaks a hand toward the samosa while the others argue",
        "fix": "the samosa is suddenly gone from the plate: somebody ate it (who it was is the twist)",
        "seeds": ("a family court case for one samosa", "everyone pretends to be on a diet",
                  "a race of excuses why each one deserves it", "someone has counted the samosas in writing"),
        "options": (("MAIN KHAUNGA", "खुद खाओगे", "Khud khaoge"), ("BAANT DUNGA", "बाँट दोगे", "baant doge")),
        "tags": ("aakhri samosa comedy", "samosa cartoon", "family comedy hindi"),
        "hashtags": ("#SamosaLover", "#DesiFamily"), "place": "the hall, around the table",
    },
    "wallet": {
        "trouble": "an open wallet full of notes is lying on the table and nobody knows whose it is",
        "wrong": "quietly pulls the wallet closer and already plans how to spend the money",
        "fix": "somebody finally looks inside for a name (whose it really is comes as the twist)",
        "seeds": ("everybody suddenly remembers losing a wallet", "each one describes it wrongly",
                  "papa tests the family's honesty", "the society's lost-and-found becomes a drama"),
        "options": (("RAKH LO", "रख लोगे", "Rakh loge"), ("LAUTA DO", "लौटा दोगे", "lauta doge")),
        "tags": ("imaandari comedy", "wallet mila comedy", "family comedy hindi"),
        "hashtags": ("#DesiFamily", "#HindiKahani"), "place": "the hall, around the table",
    },
    "gift": {
        "trouble": "a gift box with no name on it stands on the table, and it moves by itself",
        "wrong": "reaches out to open it although it just jumped",
        "fix": "the lid flies open with glitter (what the box was really for is the twist)",
        "seeds": ("everyone thinks it is for them", "someone forgot an anniversary", "someone thinks it is a prank",
                  "it was meant for the neighbours"),
        "options": (("KHOL DO", "खोल दोगे", "Khol doge"), ("NAAM DHOONDHO", "नाम ढूँढोगे", "naam dhoondhoge")),
        "tags": ("gift comedy hindi", "surprise gift cartoon", "family comedy hindi"),
        "hashtags": ("#DesiFamily", "#FunnyCartoon"), "place": "the hall, around the table",
    },
    "pot": {
        "trouble": "mummy's favourite flower pot lies in pieces on the table and she is about to come home",
        "wrong": "tries to put the pieces back together and blame somebody else",
        "fix": "the truth comes out all at once (who really broke it is the twist)",
        "seeds": ("everyone has a perfect alibi", "a detective investigation by the youngest", "the blame moves in a circle",
                  "glue makes everything worse"),
        "options": (("CHHUPA LO", "छुपा लोगे", "Chhupa loge"), ("SACH BOLO", "सच बोलोगे", "sach bologe")),
        "tags": ("mummy ka gamla toot gaya", "mummy comedy cartoon", "family comedy hindi"),
        "hashtags": ("#IndianMom", "#DesiFamily"), "place": "the hall, around the table",
    },
    "report": {
        "trouble": "a report card with terrible marks in red is lying on the table and the parents have just seen it",
        "wrong": "tries to explain the marks with a ridiculous excuse",
        "fix": "somebody turns the report card over and reads the name (whose it really is comes as the twist)",
        "seeds": ("it is papa's own old report card", "the marks are compared with the neighbour's child",
                  "the excuse keeps getting bigger", "dadi knows a secret about papa's school days"),
        "options": (("CHHUPA DO", "छुपा दोगे", "Chhupa doge"), ("DIKHA DO", "दिखा दोगे", "dikha doge")),
        "tags": ("report card comedy", "result comedy hindi", "papa comedy cartoon"),
        "hashtags": ("#ExamResult", "#IndianParents"), "place": "the hall, around the table",
    },
    # 31 Dec 2026: what every Indian family argues about at home, with a side to take. Shorts of this kind got 100,000 views
    # and more in a week on channels with under 1,000 subscribers, while a trouble that happens to somebody stayed at 1,000
    "mehmaan": {
        "trouble": "guests are about to arrive and one big special samosa stands on the table that nobody at home may touch, "
                   "because the good things are always kept for guests",
        "wrong": "reaches for the samosa before the guests come, and argues that family should come first",
        "fix": "the plate is suddenly empty although the guests have not come yet (who ate everything is the twist)",
        "seeds": ("the good plates and the good biscuits also come out only for guests", "somebody pretends to be a guest at the "
                  "own front door to get a samosa", "the guests call: they have already eaten", "the one who made the rule has "
                  "crumbs on the face"),
        "options": (("PEHLE MEHMAAN", "पहले मेहमान", "Pehle mehmaan"), ("PEHLE GHARWALE", "पहले घरवाले", "pehle gharwale")),
        "tags": ("mehmaan comedy", "ghar mein mehmaan aaye", "mummy papa comedy", "family comedy hindi"),
        "hashtags": ("#DesiFamily", "#IndianMom"), "place": "the hall, around the table",
    },
    "shagun": {
        "trouble": "a visiting relative gave the youngest one money as shagun, it lies in the open purse on the table, and the "
                   "elders say the famous words that they will only keep it safe",
        "wrong": "tries to hide the money before the elders can keep it safe",
        "fix": "somebody asks to see all the shagun money that was kept safe in the last ten years",
        "seeds": ("everybody in the family has a different use for the money already", "a written account of every note since "
                  "childhood is brought out", "the elder's own mother kept the elder's money safe too, and never gave it back",
                  "the money really was saved, for something lovely"),
        "options": (("KHUD RAKHO", "खुद रखोगे", "Khud rakhoge"), ("MUMMY KO DO", "मम्मी को दोगे", "mummy ko doge")),
        "tags": ("shagun ke paise", "mummy paise rakh leti hai", "mummy papa comedy", "family comedy hindi"),
        "hashtags": ("#DesiFamily", "#IndianParents"), "place": "the hall, around the table",
    },
    "chhutti": {
        "trouble": "mummy has taken a holiday from all housework for one day, so somebody else made the tea on the table, it tastes "
                   "terrible, and nobody dares to say it",
        "wrong": "proudly serves one more cup and waits for praise",
        "fix": "the one who made the tea finally takes a sip of it",
        "seeds": ("salt went in instead of sugar", "one day without mummy and nobody finds a single thing in the house",
                  "everybody praises the tea and pours it into the flower pot", "a list of everything mummy does in a day is longer "
                  "than the curtain"),
        "options": (("SACH BOL DO", "सच बोलोगे", "Sach bologe"), ("CHUPCHAAP PI LO", "चुपचाप पी लोगे", "chupchaap pi loge")),
        "tags": ("mummy ki chhutti", "papa ki chai comedy", "mummy papa comedy", "family comedy hindi"),
        "hashtags": ("#IndianMom", "#DesiFamily"), "place": "the hall, around the table",
    },
}
# Stories with feeling (28 Dec 2026): one lovable person has a strange little habit and hides why; the family finds out, and
# the reason is love. "ask" is the question at the end: two rows on screen and the same question for the description.
LOVE = {
    "tiffin": {
        "trouble": "every single day somebody in the family packs one extra steel tiffin, hides it and will not say who it is for",
        "wrong": "secretly reaches for the hidden tiffin to find out who it is for",
        "fix": "the tiffin is opened and the one who hid it finally tells the truth",
        "seeds": ("it is for the guard, who skips lunch to save money for his daughter's school fees",
                  "it is for an old teacher who lives alone now", "it is for a boy who studies under the street lamp",
                  "somebody once shared a tiffin with them on their hungriest day, and they never forgot it"),
        "ask": ("GHAR MEIN SABSE ZYADA KHAYAL", "MAA YA PAPA?", "Aapke ghar mein sabka khayal kaun rakhta hai, Maa ya Papa?"),
        "tags": ("emotional story hindi", "papa ka pyaar", "tiffin story cartoon"),
        "hashtags": ("#EmotionalStory", "#HindiKahani"), "place": "the hall, around the table",
    },
    "chai": {
        "trouble": "every evening somebody in the family pours two cups of tea, although they always sit there alone",
        "wrong": "reaches for the second cup that nobody ever drinks",
        "fix": "the second cup is finally pushed across the table, and the truth comes out",
        "seeds": ("the second cup is for a friend who moved far away and drinks tea at the same minute",
                  "it waits for somebody in the family who always comes home late from work",
                  "it began as a promise on the worst day of their life",
                  "they only want one person to sit down with them for five minutes"),
        "ask": ("CHAI KISKE SAATH?", "MAA YA DOST?", "Aap apni chai kiske saath peete ho, Maa ya dost?"),
        "tags": ("emotional story hindi", "chai wali kahani", "family emotional cartoon"),
        "hashtags": ("#EmotionalStory", "#ChaiLover"), "place": "the hall, around the table",
    },
    "chashma": {
        "trouble": "somebody in the family has worn the same broken glasses for months, tied together with red thread, and always "
                   "says a new pair is not needed",
        "wrong": "grabs the broken glasses from the table to throw them away",
        "fix": "it comes out where the money for the new glasses really went",
        "seeds": ("the money for the glasses became somebody's exam fee", "it became a birthday present nobody could explain",
                  "the children secretly saved up for a new pair at the same time", "the thread was tied by a small child long ago"),
        "ask": ("APNI KHUSHI KAUN CHHODTA HAI", "MAA YA PAPA?", "Aapke liye apni khushi kisne chhodi hai, Maa ya Papa ne?"),
        "tags": ("papa emotional story", "maa baap ka pyaar", "emotional cartoon hindi"),
        "hashtags": ("#EmotionalStory", "#MaaBaap"), "place": "the hall, around the table",
    },
    "chitthi": {
        "trouble": "every night somebody in the family writes a letter, hides it in a box and never posts it",
        "wrong": "opens the box to read one of the secret letters",
        "fix": "one letter is read out, and everybody understands who all of them are for",
        "seeds": ("there is one letter for every birthday still to come", "they write down what they are too shy to say aloud",
                  "they are learning to write in secret, to surprise a grandchild", "each letter says sorry for one small quarrel"),
        "ask": ("DIL KI BAAT", "BOL DETE HO YA CHHUPATE HO?", "Aap dil ki baat bol dete ho ya chhupate ho?"),
        "tags": ("emotional letter story", "dadi ka pyaar", "emotional cartoon hindi"),
        "hashtags": ("#EmotionalStory", "#DadiKaPyaar"), "place": "the hall, around the table",
    },
    "gullak": {
        "trouble": "somebody in the family has dropped one coin into a clay money box every day for a whole year, and gets angry "
                   "when anyone asks what it is for",
        "wrong": "lifts the clay money box to shake it and guess",
        "fix": "the clay money box breaks open, and it comes out what the coins were for",
        "seeds": ("the coins are for one old dream of somebody else in the house", "they are for a bus ticket to see somebody",
                  "two people saved for each other without knowing it", "the coins are far too few, and still they are everything"),
        "ask": ("PEHLI BACHAT KISKE LIYE?", "MAA YA PAPA?", "Aap apni pehli bachat kisko doge, Maa ya Papa ko?"),
        "tags": ("gullak emotional story", "bachat ki kahani", "emotional cartoon hindi"),
        "hashtags": ("#EmotionalStory", "#Gullak"), "place": "the hall, around the table",
    },
    "ghadi": {
        "trouble": "every morning somebody in the family winds an old clock that stopped years ago, and nobody may touch it",
        "wrong": "takes the dead old clock from the table to sell it as scrap",
        "fix": "the old clock begins to tick again, and it comes out why it was kept",
        "seeds": ("it stopped in the minute when somebody left home for work far away", "it was the first thing they ever bought together",
                  "a child once promised to repair it one day", "it was the alarm that woke a whole family for a school exam"),
        "ask": ("PURANI CHEEZEIN", "SAMBHALTE HO YA BECHTE HO?", "Aap purani cheezein sambhalte ho ya bech dete ho?"),
        "tags": ("purani ghadi kahani", "emotional story hindi", "dadaji ki yaad"),
        "hashtags": ("#EmotionalStory", "#PuraniYaadein"), "place": "the hall, around the table",
    },
}
ALL = {**DANGERS, **COMEDY, **LOVE}
