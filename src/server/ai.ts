import { GoogleGenAI, Type } from '@google/genai';
import type { Language } from '../shared/types.ts';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface VisionVehicleAnalysis {
  mode: 'live_ai' | 'demo';
  modeReason?: string;
  brand: string;
  model: string;
  estimatedYear: number;
  yearRange: string;
  bodyType: string;
  fuelType: string;
  color: string;
  confidence: number;
  exteriorAnalysis: string;
  similarModels: string[];
  estimatedMarketPriceUsd: number;
}

const DEMO_PROFILES: Record<string, Omit<VisionVehicleAnalysis, 'mode' | 'modeReason'>> = {
  bmw: {
    brand: 'BMW',
    model: 'M5 Competition',
    estimatedYear: 2022,
    yearRange: '2021–2023',
    bodyType: 'Sedan',
    fuelType: 'Benzin',
    color: 'Sapphire Ko‘k',
    confidence: 96,
    exteriorAnalysis:
      'Demo tahlil: Old radiator panjarasi, L-shaklidagi lazer faralar va kengaytirilgan M qanot chiziqlari F90 M5 LCI avlodiga mos keladi.',
    similarModels: ['BMW 530i', 'Mercedes-Benz E 63 AMG', 'Porsche Panamera'],
    estimatedMarketPriceUsd: 94000,
  },
  mercedes: {
    brand: 'Mercedes-Benz',
    model: 'GLE 450',
    estimatedYear: 2023,
    yearRange: '2021–2024',
    bodyType: 'SUV',
    fuelType: 'Gibrid',
    color: 'Marvarid Oq',
    confidence: 95,
    exteriorAnalysis:
      'Demo tahlil: Panamericana/Diamond panjara dizayni, LED Multibeam faralar va V167 kuzov proporsiyalari aniqlangan.',
    similarModels: ['BMW X5', 'Porsche Cayenne', 'Li L9'],
    estimatedMarketPriceUsd: 88500,
  },
  byd: {
    brand: 'BYD',
    model: 'Han EV',
    estimatedYear: 2024,
    yearRange: '2023–2024',
    bodyType: 'Sedan',
    fuelType: 'Elektr',
    color: 'Obsidian Qora',
    confidence: 97,
    exteriorAnalysis:
      'Demo tahlil: Dragon Face aerodinamik old qismi, yashirin eshik tutqichlari va past qarshilik koeffitsiyentli kupe-sedan silueti.',
    similarModels: ['BYD Seal', 'Zeekr 007', 'Porsche Taycan'],
    estimatedMarketPriceUsd: 36800,
  },
  chevrolet: {
    brand: 'Chevrolet',
    model: 'Malibu 2 Turbo',
    estimatedYear: 2023,
    yearRange: '2021–2024',
    bodyType: 'Sedan',
    fuelType: 'Benzin',
    color: 'Kumushrang',
    confidence: 94,
    exteriorAnalysis:
      'Demo tahlil: Ikki qismli xromlangan old panjara, toraytirilgan LED kunduzgi chiroqlar va fastback uslubidagi orqa ustun.',
    similarModels: ['Kia K5', 'Hyundai Sonata', 'Toyota Camry'],
    estimatedMarketPriceUsd: 26500,
  },
  porsche: {
    brand: 'Porsche',
    model: 'Taycan',
    estimatedYear: 2024,
    yearRange: '2022–2024',
    bodyType: 'Sedan',
    fuelType: 'Elektr',
    color: 'Muz Kulrang',
    confidence: 96,
    exteriorAnalysis:
      'Demo tahlil: 4-nuqtali matritsali LED faralar, vertikal havo kanallari va muskulotli orqa qanot chiziqlari elektr sport sedanga xos.',
    similarModels: ['BYD Han EV', 'Zeekr 001', 'BMW i5'],
    estimatedMarketPriceUsd: 107000,
  },
};

function selectDemoProfile(hint?: string): Omit<VisionVehicleAnalysis, 'mode' | 'modeReason'> {
  const lower = (hint || '').toLowerCase();
  if (lower.includes('bmw') || lower.includes('m5')) return DEMO_PROFILES.bmw;
  if (lower.includes('mercedes') || lower.includes('gle')) return DEMO_PROFILES.mercedes;
  if (lower.includes('byd') || lower.includes('han') || lower.includes('hero')) return DEMO_PROFILES.byd;
  if (lower.includes('chevrolet') || lower.includes('malibu')) return DEMO_PROFILES.chevrolet;
  if (lower.includes('porsche') || lower.includes('taycan')) return DEMO_PROFILES.porsche;
  return DEMO_PROFILES.byd;
}

export async function analyzeCarImageWithGemini(params: {
  base64Data: string;
  mimeType: string;
  lang: Language;
  forceDemo?: boolean;
  hint?: string;
}): Promise<VisionVehicleAnalysis> {
  const langInstruction =
    params.lang === 'ru'
      ? 'Respond in Russian for exteriorAnalysis.'
      : params.lang === 'en'
        ? 'Respond in English for exteriorAnalysis.'
        : 'Respond in Uzbek (Latin script) for exteriorAnalysis.';

  if (params.forceDemo) {
    const profile = selectDemoProfile(params.hint);
    return {
      mode: 'demo',
      modeReason: 'Foydalanuvchi tomonidan Demo rejim tanlandi.',
      ...profile,
    };
  }

  const ai = getAiClient();
  if (!ai) {
    const profile = selectDemoProfile(params.hint);
    return {
      mode: 'demo',
      modeReason: 'GEMINI_API_KEY sozlanmaganligi sababli Demo rejim natijasi ko‘rsatilmoqda.',
      ...profile,
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || 'image/jpeg',
              data: params.base64Data,
            },
          },
          {
            text:
              `Analyze this vehicle image as an expert automotive appraiser in Uzbekistan. ` +
              `Identify the exact brand, model, estimated production year, year range, body type (Sedan, SUV, Crossover, Hatchback, Coupe, or Liftback), ` +
              `fuel type (Elektr, Benzin, Gibrid, Gaz / Benzin, or Dizel), exterior color, confidence percentage (0-100), ` +
              `detailed exterior visual analysis, 3 similar competing models popular in Uzbekistan, and estimated market price in USD. ` +
              `${langInstruction}`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            brand: { type: Type.STRING },
            model: { type: Type.STRING },
            estimatedYear: { type: Type.INTEGER },
            yearRange: { type: Type.STRING },
            bodyType: { type: Type.STRING },
            fuelType: { type: Type.STRING },
            color: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            exteriorAnalysis: { type: Type.STRING },
            similarModels: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            estimatedMarketPriceUsd: { type: Type.INTEGER },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    if (!parsed.brand || !parsed.model) {
      throw new Error('Incomplete AI vision response');
    }

    return {
      mode: 'live_ai',
      brand: String(parsed.brand),
      model: String(parsed.model),
      estimatedYear: Number(parsed.estimatedYear) || 2023,
      yearRange: String(parsed.yearRange || `${Number(parsed.estimatedYear) || 2023}`),
      bodyType: String(parsed.bodyType || 'Sedan'),
      fuelType: String(parsed.fuelType || 'Benzin'),
      color: String(parsed.color || 'Kumushrang'),
      confidence: Math.min(99, Math.max(50, Math.round(Number(parsed.confidence) || 88))),
      exteriorAnalysis: String(parsed.exteriorAnalysis || ''),
      similarModels: Array.isArray(parsed.similarModels) ? parsed.similarModels.slice(0, 4).map(String) : [],
      estimatedMarketPriceUsd: Number(parsed.estimatedMarketPriceUsd) || 28000,
    };
  } catch (err: any) {
    console.error('Gemini Vision fallback notice:', err?.message || err);
    throw err;
  }
}

export async function estimateCarPriceWithGemini(params: {
  brand: string;
  model: string;
  year: number;
  mileageKm: number;
  fuelType: string;
  comparableAvgUsd: number;
  lang: Language;
}): Promise<{ mode: 'live_ai' | 'demo'; estimatedPriceUsd: number; reasoning: string }> {
  const ai = getAiClient();
  if (!ai) {
    const agePenalty = Math.max(0, 2026 - params.year) * 0.04;
    const mileagePenalty = Math.min(0.25, (params.mileageKm / 100000) * 0.08);
    const heuristic = Math.round(params.comparableAvgUsd * (1 - agePenalty * 0.25 - mileagePenalty * 0.25));
    return {
      mode: 'demo',
      estimatedPriceUsd: Math.max(5000, heuristic),
      reasoning:
        params.lang === 'ru'
          ? 'Демо-оценка на основе среднерыночных объявлений платформы.'
          : params.lang === 'en'
            ? 'Demo valuation computed from comparable marketplace listings.'
            : 'Demo baholash: platformadagi o‘xshash e’lonlar o‘rtacha narxi asosida hisoblandi.',
    };
  }

  const langPrompt =
    params.lang === 'ru'
      ? 'Write reasoning in Russian.'
      : params.lang === 'en'
        ? 'Write reasoning in English.'
        : 'Write reasoning in Uzbek (Latin script).';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Estimate realistic Uzbekistan automotive market price in USD for: ${params.year} ${params.brand} ${params.model}, ${params.mileageKm} km mileage, ${params.fuelType} fuel. Platform comparable average is $${params.comparableAvgUsd}. ${langPrompt}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          estimatedPriceUsd: { type: Type.INTEGER },
          reasoning: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim());
  return {
    mode: 'live_ai',
    estimatedPriceUsd: Number(parsed.estimatedPriceUsd) || params.comparableAvgUsd,
    reasoning: String(parsed.reasoning || ''),
  };
}
