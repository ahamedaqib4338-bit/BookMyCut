import type { CategoryId } from "@/lib/types";

type Row = [name: string, category: CategoryId, price: number, duration: number, description: string];

/** Starting points for the admin builder. Prices are typical examples to be replaced with the salon's own. */
export const SERVICE_TEMPLATES: Record<string, Row[]> = {
  "Hair salon": [
    ["Ladies' Cut & Blow-dry", "hair", 3500, 60, "Wash, cut and blow-dry finish."],
    ["Gents' Cut", "mens", 1500, 30, "Cut, wash and style."],
    ["Root Touch-up", "colour", 5500, 90, "Colour matched to your existing shade."],
    ["Hair Spa Treatment", "hair", 4000, 60, "Conditioning mask, steam and scalp massage."],
  ],
  Barbershop: [
    ["Classic Haircut", "mens", 1500, 30, "Scissor or clipper cut with styling."],
    ["Skin Fade", "mens", 2000, 45, "Blended fade with a clean line-up."],
    ["Beard Trim & Shape", "mens", 1000, 30, "Trim, line-up and beard oil."],
    ["Haircut & Beard", "mens", 2300, 60, "Cut and beard in one visit."],
  ],
  "Beauty & nails": [
    ["Classic Manicure", "nails", 1800, 45, "Shape, cuticle care and polish."],
    ["Spa Pedicure", "nails", 3200, 60, "Soak, scrub, massage and polish."],
    ["Full Face Threading", "beauty", 1500, 30, "Brows, lip, chin and sides."],
    ["Clean-up Facial", "skin", 3500, 45, "Cleanse, scrub and mask."],
  ],
  "Spa & wellness": [
    ["Full Body Massage", "spa", 7500, 60, "Relaxing oil massage."],
    ["Head, Neck & Shoulder", "spa", 4000, 45, "Focused massage for tired shoulders."],
    ["Foot Reflexology", "spa", 3500, 45, "Pressure-point work for the feet."],
    ["Glow Facial", "skin", 6000, 60, "Brightening facial with a cooling mask."],
  ],
  "Bridal studio": [
    ["Kandyan Bridal Dressing", "bridal", 60000, 240, "Draping, hair, makeup and jewellery placement."],
    ["Western Bridal Makeup", "bridal", 45000, 180, "Makeup, hair styling and veil placement."],
    ["Bridal Trial Session", "bridal", 12000, 90, "Test your look before the day."],
    ["Saree Draping", "beauty", 3500, 30, "Osariya or Indian style."],
  ],
};
