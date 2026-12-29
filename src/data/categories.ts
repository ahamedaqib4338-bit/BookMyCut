import type { CategoryId } from "@/lib/types";
import { IMG } from "./images";

export const CATEGORIES: { id: CategoryId; name: string; blurb: string; image: string }[] = [
  { id: "hair", name: "Haircuts & Styling", blurb: "Cuts, blow-dries and treatments", image: IMG.blowDry },
  { id: "colour", name: "Hair Colouring", blurb: "Balayage, highlights and tints", image: IMG.pinkColour },
  { id: "beauty", name: "Beauty Treatments", blurb: "Threading, waxing and lashes", image: IMG.palette },
  { id: "skin", name: "Facials & Skincare", blurb: "Clean-ups, peels and masks", image: IMG.clayMask },
  { id: "nails", name: "Nail Care", blurb: "Manicures, gels and nail art", image: IMG.nudeNails },
  { id: "bridal", name: "Bridal & Makeup", blurb: "Kandyan and Western bridal", image: IMG.makeup },
  { id: "mens", name: "Men's Grooming", blurb: "Fades, shaves and beard care", image: IMG.barberDry },
  { id: "spa", name: "Spa & Wellness", blurb: "Massage and Ayurvedic rituals", image: IMG.headMassage },
];

export const categoryName = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.name ?? id;

export const CITIES = ["Colombo", "Kandy", "Negombo", "Galle"];
