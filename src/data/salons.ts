import type { CategoryId, DayHours, Review, Salon, Service, Staff } from "@/lib/types";
import { IMG } from "./images";

type ServiceRow = [name: string, category: CategoryId, price: number, duration: number, description: string];
/** `does` lists service positions; omit for all services. */
type StaffRow = [name: string, title: string, days: number[], start: string, end: string, does?: number[]];

const ALL = [0, 1, 2, 3, 4, 5, 6];

const week = (open: string, close: string, closed: number[] = [], sunday?: [string, string]): DayHours[] =>
  ALL.map((d) => ({
    open: d === 0 && sunday ? sunday[0] : open,
    close: d === 0 && sunday ? sunday[1] : close,
    closed: closed.includes(d),
  }));

const review = (author: string, rating: number, service: string, text: string): Review => ({
  author,
  rating,
  service,
  text,
});

function build(
  base: Omit<Salon, "services" | "leadSlots" | "staff" | "featured" | "status" | "email" | "reviews" | "theme" | "registrationNo" | "checks"> &
    Partial<Pick<Salon, "featured" | "status" | "reviews" | "theme" | "checks">>,
  serviceRows: ServiceRow[],
  staffRows: StaffRow[],
): Salon {
  const services: Service[] = serviceRows.map(([name, category, price, duration, description], i) => ({
    id: `${base.id}-s${i + 1}`,
    name,
    category,
    price,
    duration,
    description,
  }));
  const staff: Staff[] = staffRows.map(([name, title, days, start, end, does], i) => ({
    id: `${base.id}-t${i + 1}`,
    name,
    title,
    days,
    start,
    end,
    serviceIds: (does ?? services.map((_, n) => n)).map((n) => services[n].id),
  }));
  return {
    featured: false,
    leadSlots: 2,
    status: "approved",
    reviews: [],
    theme: "rose",
    checks: { registration: true, owner: true, premises: true },
    ...base,
    registrationNo: `DEMO-${base.id.toUpperCase()}`,
    email: `${base.id}@salonconnect.demo`,
    services,
    staff,
  };
}

export const SALONS: Salon[] = [
  build(
    {
      id: "sandali",
      name: "Sandali Hair & Beauty",
      tagline: "Lived-in colour and polished cuts in Cinnamon Gardens",
      description:
        "Sandali is a light-filled studio on Ward Place known for soft, low-maintenance colour and precise cutting. Every visit starts with a proper consultation, and the team works with ammonia-free colour suited to Sri Lankan hair and humidity.",
      city: "Colombo",
      area: "Colombo 07",
      address: "42 Ward Place, Colombo 07",
      phone: "011 555 0142",
      ownerName: "Sandali Wickramasinghe",
      cover: IMG.blushSalon,
      gallery: [IMG.blowDry, IMG.longHair, IMG.roundBrush, IMG.basinSmile, IMG.hairTools],
      rating: 4.9,
      reviewCount: 214,
      featured: true,
      registeredOn: "2026-02-11",
      hours: week("09:00", "19:00", [], ["10:00", "17:00"]),
      reviews: [
        review("Tharushi P.", 5, "Balayage", "Exactly the soft brown I asked for, and it still looks good three months later."),
        review("Amaya R.", 5, "Signature Cut & Blow-dry", "Dilini listened, cut less than I feared and my hair finally sits properly."),
        review("Shenali D.", 4, "Keratin Smoothing", "Great result in this humidity. Parking on Ward Place is tricky, so come early."),
      ],
    },
    [
      ["Signature Cut & Blow-dry", "hair", 4500, 60, "Consultation, wash, precision cut and a smooth blow-dry finish."],
      ["Blow-dry & Styling", "hair", 2800, 45, "Wash and styled finish: sleek, bouncy or soft waves."],
      ["Balayage", "colour", 18500, 180, "Hand-painted highlights with toner, treatment and blow-dry."],
      ["Root Touch-up", "colour", 6500, 90, "Ammonia-free colour matched to your existing shade."],
      ["Keratin Smoothing", "hair", 22000, 180, "Frizz control that lasts up to four months."],
      ["Threading: Brows & Upper Lip", "beauty", 900, 15, "Clean, natural shaping by hand."],
      ["Evening Makeup", "bridal", 9500, 75, "Occasion makeup with lashes included."],
    ],
    [
      ["Dilini Fernando", "Senior Stylist", [0, 2, 3, 4, 5, 6], "09:00", "18:00", [0, 1, 2, 3, 4]],
      ["Kasun Jayawardena", "Colour Specialist", [1, 2, 3, 5, 6], "10:00", "19:00", [0, 1, 2, 3, 4]],
      ["Ishara Gunaratne", "Beauty & Makeup Artist", ALL, "09:00", "17:00", [1, 5, 6]],
    ],
  ),
  build(
    {
      id: "groom-room",
      theme: "midnight",
      name: "The Groom Room",
      tagline: "Classic barbering, no rush, Colombo 03",
      description:
        "A proper barbershop off Galle Road with leather chairs, hot towels and barbers who take their time. Walk out with a sharp fade, a clean beard line and a cup of Ceylon tea in hand.",
      city: "Colombo",
      area: "Colombo 03",
      address: "118 Galle Road, Kollupitiya, Colombo 03",
      phone: "011 555 0118",
      ownerName: "Rukshan Pereira",
      cover: IMG.barbershop,
      gallery: [IMG.fade, IMG.barberTools, IMG.shave, IMG.barberDry, IMG.clippers],
      rating: 4.8,
      reviewCount: 326,
      featured: true,
      registeredOn: "2026-01-20",
      hours: week("09:00", "20:00"),
      reviews: [
        review("Dinesh K.", 5, "Skin Fade", "Best fade in Colombo. Being able to book a slot beats queueing on a Saturday."),
        review("Imran S.", 5, "Hot Towel Shave", "Relaxing, careful and no razor burn at all."),
        review("Chamara W.", 4, "Haircut & Beard Combo", "Good value and they stick to the booked time."),
      ],
    },
    [
      ["Classic Haircut", "mens", 1800, 30, "Scissor or clipper cut with wash and styling."],
      ["Skin Fade", "mens", 2400, 45, "Zero to skin fade, blended and finished with a razor line."],
      ["Beard Trim & Shape", "mens", 1200, 30, "Trim, line-up and beard oil."],
      ["Hot Towel Shave", "mens", 2000, 45, "Traditional straight razor shave with hot towels."],
      ["Haircut & Beard Combo", "mens", 2700, 60, "Our most popular booking: cut and beard in one sitting."],
      ["Men's Express Facial", "skin", 3500, 45, "Deep cleanse, scrub and mask for city skin."],
    ],
    [
      ["Rukshan Pereira", "Master Barber", [1, 2, 3, 4, 5, 6], "09:00", "18:00"],
      ["Nuwan Silva", "Barber", [0, 2, 3, 4, 5, 6], "11:00", "20:00", [0, 1, 2, 4]],
      ["Fazil Marikar", "Barber & Skin Therapist", [0, 1, 3, 4, 5, 6], "10:00", "19:00"],
    ],
  ),
  build(
    {
      id: "araliya",
      theme: "sage",
      name: "Araliya Spa & Skin",
      tagline: "Quiet rooms and Ayurvedic oils on Havelock Road",
      description:
        "Araliya blends Ayurvedic tradition with modern skincare in a calm, garden-facing house. Therapists prepare oils in-house and tailor every facial after a short skin assessment.",
      city: "Colombo",
      area: "Colombo 05",
      address: "77 Havelock Road, Colombo 05",
      phone: "011 555 0177",
      ownerName: "Menaka Ratnayake",
      cover: IMG.spaStill,
      gallery: [IMG.headMassage, IMG.oilMassage, IMG.hotStones, IMG.clayMask, IMG.oil],
      rating: 4.9,
      reviewCount: 187,
      featured: true,
      registeredOn: "2026-02-28",
      hours: week("10:00", "20:00", [1]),
      reviews: [
        review("Ruwani M.", 5, "Shirodhara Ritual", "I nearly fell asleep. The quietest hour I have had in Colombo this year."),
        review("Natasha B.", 5, "Glow Facial", "They explained every product and my skin was clear for my cousin's wedding."),
        review("Priyanka J.", 5, "Ayurvedic Full Body Massage", "Skilled hands, lovely oils and spotless rooms."),
      ],
    },
    [
      ["Ayurvedic Full Body Massage", "spa", 9500, 90, "Warm herbal oil massage to ease tension and improve sleep."],
      ["Shirodhara Ritual", "spa", 12500, 75, "A steady stream of warm oil over the forehead for deep calm."],
      ["Hot Stone Therapy", "spa", 11000, 75, "Heated basalt stones with a slow back and shoulder massage."],
      ["Glow Facial", "skin", 7500, 60, "Brightening facial with vitamin C and a cooling mask."],
      ["Deep Cleansing Facial", "skin", 6000, 60, "Steam, extraction and clay mask for congested skin."],
      ["Head, Neck & Shoulder", "spa", 4500, 45, "A focused reset for desk-tired shoulders."],
    ],
    [
      ["Menaka Ratnayake", "Lead Therapist", [0, 2, 3, 5, 6], "10:00", "19:00"],
      ["Sewwandi Herath", "Skin Therapist", [0, 2, 4, 5, 6], "10:00", "20:00", [3, 4, 5]],
      ["Lakmini Bandara", "Spa Therapist", [2, 3, 4, 5, 6], "11:00", "20:00", [0, 1, 2, 5]],
    ],
  ),
  build(
    {
      id: "kandyan-bridal",
      theme: "bronze",
      name: "Kandyan Bridal Studio",
      tagline: "Traditional and modern bridal dressing in the hill capital",
      description:
        "Three generations of bridal dressing beside Kandy Lake. The studio specialises in full Kandyan bridal looks with traditional jewellery placement, alongside soft contemporary makeup for homecomings and engagements.",
      city: "Kandy",
      area: "Kandy Lake",
      address: "15 Sangaraja Mawatha, Kandy",
      phone: "081 555 0115",
      ownerName: "Chandrika Ekanayake",
      cover: IMG.makeup,
      gallery: [IMG.brushes, IMG.palette, IMG.longHair, IMG.nudeNails, IMG.roundBrush],
      rating: 5,
      reviewCount: 98,
      featured: true,
      registeredOn: "2026-03-09",
      hours: week("07:00", "18:00", [2]),
      reviews: [
        review("Hiruni A.", 5, "Kandyan Bridal Dressing", "Chandrika dressed my mother and now me. Every pin stayed in place all day."),
        review("Sachini L.", 5, "Homecoming Makeup", "Light, natural and beautiful in photographs."),
        review("Dulani G.", 5, "Bridal Trial Session", "The trial took away all my nerves about the day."),
      ],
    },
    [
      ["Kandyan Bridal Dressing", "bridal", 65000, 240, "Complete osariya draping, hair, makeup and jewellery placement."],
      ["Western Bridal Makeup", "bridal", 48000, 180, "Makeup, lashes, hair styling and veil placement."],
      ["Homecoming Makeup", "bridal", 28000, 120, "Soft glam makeup and hair for your second look."],
      ["Bridal Trial Session", "bridal", 12000, 90, "Test your look before the day, with photos and notes."],
      ["Bridesmaid Hair & Makeup", "bridal", 9500, 75, "Coordinated looks for your bridal party."],
      ["Saree Draping", "beauty", 3500, 30, "Osariya or Indian style, pinned to last."],
    ],
    [
      ["Chandrika Ekanayake", "Bridal Director", [0, 1, 3, 4, 5, 6], "07:00", "17:00"],
      ["Nadeesha Ranasinghe", "Makeup Artist", [0, 1, 3, 4, 5, 6], "08:00", "18:00", [1, 2, 3, 4, 5]],
    ],
  ),
  build(
    {
      id: "hantana",
      theme: "terracotta",
      name: "Hantana Hair Co.",
      tagline: "Easygoing unisex cuts above Peradeniya Road",
      description:
        "A relaxed neighbourhood salon loved by students, teachers and families. Expect honest advice, fair prices and a playlist worth staying for, with views of the Hantana hills from every chair.",
      city: "Kandy",
      area: "Peradeniya Road",
      address: "203 Peradeniya Road, Kandy",
      phone: "081 555 0203",
      ownerName: "Asanka Dissanayake",
      cover: IMG.brightSalon,
      gallery: [IMG.hairWash, IMG.blowDry, IMG.barberCut, IMG.hairTools, IMG.curls],
      rating: 4.7,
      reviewCount: 152,
      featured: true,
      registeredOn: "2026-03-22",
      hours: week("09:00", "18:30", [0]),
      reviews: [
        review("Kavindi S.", 5, "Ladies' Cut", "Affordable and they really understand wavy hair."),
        review("Pasan T.", 4, "Gents' Cut", "Quick, neat and friendly."),
        review("Udari N.", 5, "Global Colour", "Even colour and very gentle on my scalp."),
      ],
    },
    [
      ["Ladies' Cut", "hair", 2500, 45, "Wash, cut and light dry."],
      ["Gents' Cut", "mens", 1200, 30, "Clipper or scissor cut with a tidy finish."],
      ["Kids' Cut", "hair", 1000, 30, "Patient cuts for under-12s."],
      ["Global Colour", "colour", 8500, 120, "One even shade from root to tip."],
      ["Highlights: Half Head", "colour", 9800, 120, "Foil highlights to brighten around the face."],
      ["Hair Spa Treatment", "hair", 3800, 60, "Protein mask, steam and scalp massage."],
    ],
    [
      ["Asanka Dissanayake", "Founder & Stylist", [1, 2, 3, 4, 5, 6], "09:00", "18:30"],
      ["Madhavi Senanayake", "Stylist & Colourist", [1, 2, 4, 5, 6], "09:00", "17:30", [0, 2, 3, 4, 5]],
      ["Tharindu Abeysekara", "Junior Stylist", [2, 3, 4, 5, 6], "10:00", "18:30", [0, 1, 2, 5]],
    ],
  ),
  build(
    {
      id: "lagoon-nails",
      theme: "plum",
      name: "Lagoon Nail Bar",
      tagline: "Gels, art and pedicures near Negombo beach",
      description:
        "A bright nail bar on Lewis Place where tools are sterilised between every client. Come for a quick gel refresh before a beach wedding or settle in for detailed hand-painted art.",
      city: "Negombo",
      area: "Lewis Place",
      address: "61 Lewis Place, Negombo",
      phone: "031 555 0161",
      ownerName: "Shanika Costa",
      cover: IMG.manicure,
      gallery: [IMG.nudeNails, IMG.nailArt, IMG.polish, IMG.palette, IMG.spaStill],
      rating: 4.8,
      reviewCount: 131,
      featured: true,
      registeredOn: "2026-04-02",
      hours: week("10:00", "19:00", [3]),
      reviews: [
        review("Melanie F.", 5, "Gel Manicure", "Three weeks without a chip, even after sea bathing."),
        review("Anjali V.", 5, "Nail Art: Full Set", "Showed her a photo and she matched it perfectly."),
        review("Rashmi C.", 4, "Spa Pedicure", "Lovely foot massage. Book ahead for weekends."),
      ],
    },
    [
      ["Classic Manicure", "nails", 1800, 45, "Shape, cuticle care, hand massage and polish."],
      ["Gel Manicure", "nails", 3200, 60, "Chip-resistant gel colour that lasts two to three weeks."],
      ["Spa Pedicure", "nails", 3500, 60, "Soak, scrub, mask, massage and polish."],
      ["Gel Extensions", "nails", 6800, 120, "Sculpted extensions with your choice of shape."],
      ["Nail Art: Full Set", "nails", 4800, 90, "Hand-painted designs over gel."],
      ["Gel Removal & Care", "nails", 1200, 30, "Gentle soak-off with nourishing oil."],
      ["Half Leg Wax", "beauty", 2200, 30, "Warm wax with soothing aloe finish."],
    ],
    [
      ["Shanika Costa", "Nail Artist & Owner", [0, 1, 2, 4, 5, 6], "10:00", "19:00"],
      ["Dinusha Mendis", "Nail Technician", [0, 1, 2, 5, 6], "10:00", "18:00", [0, 1, 2, 5, 6]],
    ],
  ),
  build(
    {
      id: "seabreeze",
      theme: "ocean",
      name: "Seabreeze Salon & Spa",
      tagline: "Hair, skin and massage a short walk from the shore",
      description:
        "A full-service salon for locals and travellers along the Porutota Road strip. Pair a cut with a massage, or bring the whole family and let everyone choose their own treatment.",
      city: "Negombo",
      area: "Ettukala",
      address: "140 Porutota Road, Ettukala, Negombo",
      phone: "031 555 0140",
      ownerName: "Jude Perera",
      cover: IMG.mirrorSalon,
      gallery: [IMG.oilMassage, IMG.facial, IMG.hairWash, IMG.hotStones, IMG.roundBrush],
      rating: 4.6,
      reviewCount: 109,
      registeredOn: "2026-04-18",
      hours: week("09:00", "20:00"),
      reviews: [
        review("Sarah J.", 5, "Coconut Oil Massage", "Booked from the hotel in two minutes. Wonderful massage."),
        review("Nimali H.", 4, "Cut & Style", "Good cut, and my husband had his done at the same time."),
        review("Roshan F.", 5, "After-sun Facial", "Saved my face after a day on the lagoon."),
      ],
    },
    [
      ["Cut & Style", "hair", 3200, 60, "Wash, cut and finish for any length."],
      ["Gents' Cut & Wash", "mens", 1600, 30, "Quick, tidy cut with a head massage."],
      ["Coconut Oil Massage", "spa", 6500, 60, "Full body massage using cold-pressed local coconut oil."],
      ["Foot Reflexology", "spa", 3800, 45, "Pressure-point work for tired feet."],
      ["After-sun Facial", "skin", 5200, 60, "Aloe and cucumber facial to calm sun-exposed skin."],
      ["Root Colour", "colour", 5500, 90, "Regrowth cover with conditioning treatment."],
    ],
    [
      ["Jude Perera", "Salon Manager & Stylist", [1, 2, 3, 4, 5, 6], "09:00", "18:00", [0, 1, 5]],
      ["Anoma Kumari", "Massage Therapist", [0, 1, 2, 4, 5, 6], "11:00", "20:00", [2, 3]],
      ["Sherine Fonseka", "Skin & Hair Therapist", [0, 2, 3, 4, 5, 6], "10:00", "19:00", [0, 3, 4, 5]],
    ],
  ),
  build(
    {
      id: "fort-fringe",
      theme: "terracotta",
      name: "Fort & Fringe",
      tagline: "A small colour studio inside Galle Fort",
      description:
        "Three chairs, high ceilings and one very good colourist. Fort & Fringe takes a limited number of clients each day so that every cut and colour gets unhurried attention.",
      city: "Galle",
      area: "Galle Fort",
      address: "28 Pedlar Street, Galle Fort",
      phone: "091 555 0128",
      ownerName: "Yasara de Alwis",
      cover: IMG.monoSalon,
      gallery: [IMG.pinkColour, IMG.curls, IMG.longHair, IMG.basinSmile, IMG.hairTools],
      rating: 4.9,
      reviewCount: 76,
      registeredOn: "2026-05-06",
      hours: week("10:00", "18:00", [1]),
      reviews: [
        review("Emma T.", 5, "Creative Colour", "Yasara is an artist. Worth the drive from Colombo."),
        review("Senuri K.", 5, "Restyle Cut", "A big change that I love. She talked me through every step."),
      ],
    },
    [
      ["Restyle Cut", "hair", 5500, 75, "A full change of shape with styling lesson."],
      ["Fringe Trim", "hair", 800, 15, "A quick tidy between cuts."],
      ["Creative Colour", "colour", 24000, 210, "Vivid or fashion shades including pre-lightening."],
      ["Gloss & Tone", "colour", 5800, 60, "Refresh faded colour and add shine."],
      ["Curl Cut", "hair", 6500, 90, "Dry cut shaped curl by curl."],
    ],
    [
      ["Yasara de Alwis", "Owner & Colourist", [0, 2, 3, 4, 5, 6], "10:00", "18:00"],
      ["Pubudu Lakshan", "Stylist", [0, 3, 4, 5, 6], "10:00", "18:00", [0, 1, 4]],
    ],
  ),
  build(
    {
      id: "serendib-style",
      name: "Serendib Style Studio",
      tagline: "Affordable family salon in Dehiwala",
      description:
        "A new family salon on Hill Street offering everyday cuts, threading and facials with extended evening hours for working customers.",
      city: "Colombo",
      area: "Dehiwala",
      address: "9 Hill Street, Dehiwala",
      phone: "011 555 0109",
      ownerName: "Gayani Weerasinghe",
      cover: IMG.hairWash,
      gallery: [IMG.roundBrush, IMG.facial],
      rating: 0,
      reviewCount: 0,
      status: "draft",
      checks: { registration: true, owner: true, premises: false },
      registeredOn: "2026-12-26",
      hours: week("10:00", "21:00", [1]),
    },
    [
      ["Everyday Cut", "hair", 1800, 45, "Wash and cut for all ages."],
      ["Full Face Threading", "beauty", 1500, 30, "Brows, lip, chin and sides."],
      ["Fruit Facial", "skin", 3200, 60, "Fresh papaya and pineapple enzyme facial."],
      ["Straightening", "hair", 14000, 180, "Long-lasting straightening with aftercare."],
      ["Party Makeup", "bridal", 6500, 60, "Makeup and simple hairdo."],
    ],
    [
      ["Gayani Weerasinghe", "Owner & Beautician", [0, 2, 3, 4, 5, 6], "10:00", "19:00"],
      ["Hansika Peris", "Stylist", [0, 2, 4, 5, 6], "12:00", "21:00", [0, 1, 3]],
    ],
  ),
];
