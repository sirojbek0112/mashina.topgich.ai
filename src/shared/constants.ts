import { Language } from './types.ts';

export interface RegionInfo {
  id: string;
  uz: string;
  ru: string;
  en: string;
  lat: number;
  lng: number;
  svgX: number;
  svgY: number;
}

export const UZ_REGIONS: RegionInfo[] = [
  { id: 'toshkent_sh', uz: 'Toshkent shahri', ru: 'г. Ташкент', en: 'Tashkent City', lat: 41.2995, lng: 69.2401, svgX: 620, svgY: 188 },
  { id: 'toshkent_vil', uz: 'Toshkent viloyati', ru: 'Ташкентская обл.', en: 'Tashkent Region', lat: 41.1167, lng: 69.5833, svgX: 642, svgY: 220 },
  { id: 'samarqand', uz: 'Samarqand', ru: 'Самарканд', en: 'Samarkand', lat: 39.6542, lng: 66.9597, svgX: 485, svgY: 270 },
  { id: 'buxoro', uz: 'Buxoro', ru: 'Бухара', en: 'Bukhara', lat: 39.7747, lng: 64.4286, svgX: 375, svgY: 272 },
  { id: 'fargona', uz: "Farg'ona", ru: 'Фергана', en: 'Fergana', lat: 40.3864, lng: 71.7864, svgX: 735, svgY: 238 },
  { id: 'andijon', uz: 'Andijon', ru: 'Андижан', en: 'Andijan', lat: 40.7821, lng: 72.3442, svgX: 775, svgY: 215 },
  { id: 'namangan', uz: 'Namangan', ru: 'Наманган', en: 'Namangan', lat: 40.9983, lng: 71.6726, svgX: 732, svgY: 192 },
  { id: 'navoiy', uz: 'Navoiy', ru: 'Навои', en: 'Navoiy', lat: 40.0844, lng: 65.3792, svgX: 410, svgY: 205 },
  { id: 'qashqadaryo', uz: 'Qashqadaryo', ru: 'Кашкадарья', en: 'Kashkadarya', lat: 38.8606, lng: 65.7891, svgX: 455, svgY: 325 },
  { id: 'surxondaryo', uz: 'Surxondaryo', ru: 'Сурхандарья', en: 'Surkhandarya', lat: 37.9409, lng: 67.5709, svgX: 525, svgY: 368 },
  { id: 'jizzax', uz: 'Jizzax', ru: 'Джизак', en: 'Jizzakh', lat: 40.1158, lng: 67.8422, svgX: 540, svgY: 245 },
  { id: 'sirdaryo', uz: 'Sirdaryo', ru: 'Сырдарья', en: 'Syrdarya', lat: 40.4915, lng: 68.7811, svgX: 575, svgY: 224 },
  { id: 'xorazm', uz: 'Xorazm', ru: 'Хорезм', en: 'Khorezm', lat: 41.5504, lng: 60.6317, svgX: 255, svgY: 192 },
  { id: 'qoraqalpogiston', uz: "Qoraqalpog'iston", ru: 'Каракалпакстан', en: 'Karakalpakstan', lat: 42.4619, lng: 59.6166, svgX: 165, svgY: 135 },
];

export function getRegionLabel(regionId: string, lang: Language): string {
  const found = UZ_REGIONS.find((r) => r.id === regionId || r.uz === regionId || r.en === regionId);
  if (!found) return regionId;
  return found[lang];
}

export const CAR_BRANDS: Record<string, string[]> = {
  BYD: ['Han EV', 'Song Plus Champion', 'Chazor', 'Seal', 'Tang EV', 'Yuan Plus'],
  Chevrolet: ['Malibu 2 Turbo', 'Tracker', 'Onix', 'Equinox', 'Tahoe', 'Monza'],
  BMW: ['M5 Competition', 'X5', '530i', 'i5', 'X7', '320i'],
  'Mercedes-Benz': ['GLE 450', 'E 300', 'S 500', 'EQE', 'C 300', 'GLS 450'],
  Porsche: ['Taycan', 'Cayenne', 'Panamera', 'Macan'],
  Li: ['L7', 'L8', 'L9'],
  Kia: ['K5', 'Sportage', 'Sorento', 'EV6'],
  Hyundai: ['Sonata', 'Tucson', 'Santa Fe', 'Ioniq 5'],
  Toyota: ['Camry', 'Land Cruiser 300', 'RAV4', 'Corolla'],
  Zeekr: ['001', '007', 'X'],
};

export const BODY_TYPES = ['Sedan', 'SUV', 'Crossover', 'Hatchback', 'Coupe', 'Liftback'] as const;
export const FUEL_TYPES = ['Elektr', 'Benzin', 'Gibrid', 'Gaz / Benzin', 'Dizel'] as const;
export const TRANSMISSIONS = ['Avtomat', 'Mexanika', 'Variator (CVT)', 'Reduktor (EV)'] as const;

export const GENERATED_CAR_IMAGES = {
  heroElectric: '/src/assets/images/hero_electric_sedan_1795857716133.jpg',
  bmwM5: '/src/assets/images/car_bmw_m5_1795857716389.jpg',
  mercedesGle: '/src/assets/images/car_mercedes_gle_1795857716560.jpg',
  bydHan: '/src/assets/images/car_byd_han_1795857717230.jpg',
  chevroletMalibu: '/src/assets/images/car_chevrolet_malibu_1795857716827.jpg',
  porscheTaycan: '/src/assets/images/car_porsche_taycan_1795857717923.jpg',
};
