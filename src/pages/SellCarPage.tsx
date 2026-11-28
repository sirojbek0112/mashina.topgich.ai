import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ScanLine, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BODY_TYPES, CAR_BRANDS, FUEL_TYPES, GENERATED_CAR_IMAGES, TRANSMISSIONS, UZ_REGIONS, getRegionLabel } from '../shared/constants.ts';
import type { AiRecognitionResult, CarListing } from '../shared/types.ts';

export const SellCarPage: React.FC = () => {
  const { lang, t, user, token, editCarId, apiFetch, navigate, notify, aiAvailable } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [aiFilling, setAiFilling] = useState(false);
  const [aiValuationNote, setAiValuationNote] = useState('');

  const [brand, setBrand] = useState('BYD');
  const [model, setModel] = useState('Han EV');
  const [year, setYear] = useState(2024);
  const [mileageKm, setMileageKm] = useState(12000);
  const [bodyType, setBodyType] = useState<string>('Sedan');
  const [fuelType, setFuelType] = useState<string>('Elektr');
  const [transmission, setTransmission] = useState<string>('Reduktor (EV)');
  const [engine, setEngine] = useState('85.4 kWh');
  const [horsepower, setHorsepower] = useState(245);
  const [color, setColor] = useState('Kumushrang');
  const [priceUsd, setPriceUsd] = useState(35000);
  const [region, setRegion] = useState(user?.region || 'toshkent_sh');
  const [phone, setPhone] = useState(user?.phone || '+998 90 ');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Load existing listing if editing
  useEffect(() => {
    if (!editCarId) return;
    apiFetch<{ car: CarListing }>(`/api/cars/${editCarId}`)
      .then(({ car }) => {
        setImages(car.images || []);
        setBrand(car.brand);
        setModel(car.model);
        setYear(car.year);
        setMileageKm(car.mileageKm);
        setBodyType(car.bodyType);
        setFuelType(car.fuelType);
        setTransmission(car.transmission);
        setEngine(car.engine);
        setHorsepower(car.horsepower);
        setColor(car.color);
        setPriceUsd(car.priceUsd);
        setRegion(car.region);
        setPhone(car.sellerPhone || user?.phone || '+998 90 ');
        setDescription(car.description);
      })
      .catch((err) => notify(err.message, 'error'));
  }, [apiFetch, editCarId, notify, user?.phone]);

  if (!token || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#101828]">{t('sellTitle')}</h1>
          <p className="text-sm text-[#64748B]">
            {lang === 'ru'
              ? 'Войдите или зарегистрируйтесь, чтобы разместить объявление о продаже авто.'
              : lang === 'en'
                ? 'Please sign in or register to publish a vehicle listing.'
                : "E'lon joylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting."}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'login' })}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
            >
              {t('navLogin')}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'register' })}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-[#101828] text-sm font-semibold cursor-pointer"
            >
              {t('navRegister')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, 5)) {
        const form = new FormData();
        form.append('image', file);
        const res = await apiFetch<{ url: string }>('/api/upload', { method: 'POST', body: form });
        uploaded.push(res.url);
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAiAutoFill = async () => {
    const targetImg = images[0] || GENERATED_CAR_IMAGES.bydHan;
    setAiFilling(true);
    try {
      let bodyPayload: any = { lang, forceDemo: !aiAvailable };
      if (targetImg.startsWith('/src/assets/images/')) {
        bodyPayload.sampleImageUrl = targetImg;
      } else {
        // Fetch uploaded image from server and convert to base64
        const resp = await fetch(targetImg);
        const blob = await resp.blob();
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(blob);
        });
        bodyPayload.imageBase64 = base64;
      }

      const data = await apiFetch<AiRecognitionResult>('/api/ai/recognize', {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });

      setBrand(data.brand);
      setModel(data.model);
      setYear(data.estimatedYear);
      setBodyType(data.bodyType);
      setFuelType(data.fuelType);
      setColor(data.color);
      setPriceUsd(data.estimatedMarketPriceUsd);
      setDescription(data.exteriorAnalysis);
      if (images.length === 0) setImages([targetImg]);

      notify(
        data.mode === 'live_ai'
          ? 'AI ma’lumotlarni avtomatik to‘ldirdi!'
          : 'Demo AI ma’lumotlarni to‘ldirdi (API ulanmagan)',
        'success'
      );
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setAiFilling(false);
    }
  };

  const handleAiValuation = async () => {
    try {
      const data = await apiFetch<{ estimatedPriceUsd: number; reasoning: string }>('/api/ai/price-estimate', {
        method: 'POST',
        body: JSON.stringify({ brand, model, year, mileageKm, fuelType, lang }),
      });
      setPriceUsd(data.estimatedPriceUsd);
      setAiValuationNote(data.reasoning);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const validateStep = (targetStep: number): boolean => {
    if (targetStep === 3 && (year < 1980 || year > 2027)) {
      notify('Yil 1980 dan 2027 gacha bo‘lishi kerak', 'error');
      return false;
    }
    if (targetStep === 4 && mileageKm < 0) {
      notify('Yurgan masofa manfiy bo‘lishi mumkin emas', 'error');
      return false;
    }
    if (targetStep === 6 && priceUsd <= 0) {
      notify('Narx 0 dan katta bo‘lishi kerak', 'error');
      return false;
    }
    if (targetStep === 8 && phone.trim().length < 7) {
      notify('To‘g‘ri telefon raqamini kiriting', 'error');
      return false;
    }
    return true;
  };

  const handlePublish = async () => {
    setSubmitting(true);
    try {
      const payload = {
        brand,
        model,
        year,
        priceUsd,
        mileageKm,
        bodyType,
        fuelType,
        transmission,
        engine,
        horsepower,
        color,
        region,
        phone,
        description,
        images: images.length > 0 ? images : [GENERATED_CAR_IMAGES.chevroletMalibu],
      };

      if (editCarId) {
        await apiFetch(`/api/cars/${editCarId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify("E'lon muvaffaqiyatli yangilandi", 'success');
        navigate('car-detail', { carId: editCarId });
      } else {
        const res = await apiFetch<{ car: CarListing }>('/api/cars', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify("E'lon muvaffaqiyatli joylashtirildi!", 'success');
        navigate('car-detail', { carId: res.car.id });
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabels = [
    '1. Rasmlar',
    '2. Marka & Model',
    '3. Yil',
    '4. Masofa',
    '5. Texnik',
    '6. Narx',
    '7. Hudud',
    '8. Aloqa',
    '9. Ko‘rib chiqish',
    '10. Joylashtirish',
  ];

  const modelsForBrand = CAR_BRANDS[brand] || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-[#101828]">{t('sellTitle')}</h1>
        <p className="mt-1.5 text-sm text-[#64748B]">{t('sellSubtitle')}</p>
      </div>

      {/* 10-Step Progress Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#64748B] mb-2 tabular-nums">
          <span>{stepLabels[step - 1]}</span>
          <span>{step} / 10</span>
        </div>
        <div className="grid grid-cols-10 gap-1.5">
          {Array.from({ length: 10 }).map((_, i) => {
            const num = i + 1;
            return (
              <button
                key={num}
                type="button"
                onClick={() => setStep(num)}
                className={`h-2 rounded-full transition-colors cursor-pointer ${
                  num <= step ? 'bg-[#2563EB]' : 'bg-slate-200'
                }`}
                aria-label={`Step ${num}`}
              />
            );
          })}
        </div>
      </div>

      {/* Step Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#101828]">
                1. Avtomobil rasmlarini yuklang
              </h2>
              <button
                type="button"
                onClick={handleAiAutoFill}
                disabled={aiFilling}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                <span>{aiFilling ? t('aiAnalyzing') : t('sellAiAutofill')}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full border-2 border-dashed border-slate-300 hover:border-[#2563EB] rounded-2xl p-8 text-center transition-colors cursor-pointer bg-[#F5F7FB]/60"
            >
              <Upload className="w-8 h-8 text-[#2563EB] mx-auto mb-2" />
              <div className="text-sm font-semibold text-[#101828]">
                {uploading ? 'Yuklanmoqda...' : 'Rasmlarni tanlang (JPG, PNG, WEBP)'}
              </div>
              <div className="text-xs text-[#64748B] mt-1">5 tagacha rasm yuklash mumkin</div>
            </button>

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 text-red-600 hover:bg-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-bold text-[#101828]">2. Marka va modelni tanlang</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterBrand')}</label>
                <select
                  value={brand}
                  onChange={(e) => {
                    const nextBrand = e.target.value;
                    setBrand(nextBrand);
                    setModel((CAR_BRANDS[nextBrand] || [''])[0] || '');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm text-[#101828]"
                >
                  {Object.keys(CAR_BRANDS).map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterModel')}</label>
                {modelsForBrand.length > 0 ? (
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm text-[#101828]"
                  >
                    {modelsForBrand.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm text-[#101828]"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#101828]">3. Ishlab chiqarilgan yili</h2>
            <input
              type="number"
              min={1980}
              max={2027}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full sm:w-64 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-3 text-lg font-bold text-[#101828] tabular-nums"
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#101828]">4. Yurgan masofasi (km)</h2>
            <input
              type="number"
              min={0}
              step={500}
              value={mileageKm}
              onChange={(e) => setMileageKm(Number(e.target.value))}
              className="w-full sm:w-64 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-3 text-lg font-bold text-[#101828] tabular-nums"
            />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-bold text-[#101828]">5. Texnik xususiyatlar</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterBody')}</label>
                <select
                  value={bodyType}
                  onChange={(e) => setBodyType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                >
                  {BODY_TYPES.map((bt) => (
                    <option key={bt} value={bt}>{bt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterFuel')}</label>
                <select
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                >
                  {FUEL_TYPES.map((ft) => (
                    <option key={ft} value={ft}>{ft}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterTrans')}</label>
                <select
                  value={transmission}
                  onChange={(e) => setTransmission(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                >
                  {TRANSMISSIONS.map((tr) => (
                    <option key={tr} value={tr}>{tr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('aiColor')}</label>
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">Dvigatel / Batareya</label>
                <input
                  type="text"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">Ot kuchi (HP)</label>
                <input
                  type="number"
                  min={40}
                  max={2000}
                  value={horsepower}
                  onChange={(e) => setHorsepower(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#101828]">6. Sotuv narxi (USD)</h2>
              <button
                type="button"
                onClick={handleAiValuation}
                className="px-4 py-2 rounded-xl bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {t('sellAiValuation')}
              </button>
            </div>
            <input
              type="number"
              min={500}
              step={100}
              value={priceUsd}
              onChange={(e) => setPriceUsd(Number(e.target.value))}
              className="w-full sm:w-64 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-3 text-xl font-bold text-[#101828] tabular-nums"
            />
            {aiValuationNote && (
              <p className="text-xs text-[#2563EB] bg-[#2563EB]/5 border border-[#2563EB]/20 rounded-xl px-4 py-3">
                {aiValuationNote}
              </p>
            )}
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#101828]">7. Hududni tanlang</h2>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full sm:w-80 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-3 text-sm text-[#101828]"
            >
              {UZ_REGIONS.map((reg) => (
                <option key={reg.id} value={reg.id}>{reg[lang]}</option>
              ))}
            </select>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#101828]">8. Telefon raqami va tavsif</h2>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1.5">Telefon raqami</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                className="w-full sm:w-80 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-2.5 text-sm text-[#101828] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1.5">Qo‘shimcha ma’lumot</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Avtomobil holati, bo‘yoq, qo‘shimcha jihozlar haqida yozing..."
                className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-3 text-sm text-[#101828]"
              />
            </div>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-bold text-[#101828]">9. E’lonni ko‘rib chiqish</h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 bg-[#F5F7FB] rounded-2xl p-5 border border-slate-200/70">
              <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-white">
                <img
                  src={images[0] || GENERATED_CAR_IMAGES.chevroletMalibu}
                  alt={model}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 space-y-2">
                <div className="font-display text-xl font-bold text-[#101828]">
                  {brand} {model} · {year}
                </div>
                <div className="font-display text-2xl font-extrabold text-[#2563EB] tabular-nums">
                  ${priceUsd.toLocaleString('en-US')}
                </div>
                <div className="text-xs text-[#64748B] tabular-nums">
                  {mileageKm.toLocaleString('en-US')} km · {bodyType} · {fuelType} · {transmission}
                </div>
                <div className="text-xs text-[#64748B]">
                  {getRegionLabel(region, lang)} · {phone}
                </div>
                <p className="text-sm text-[#101828] pt-2">{description || '—'}</p>
              </div>
            </div>
          </div>
        )}

        {step === 10 && (
          <div className="space-y-4 text-center py-6">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#101828]">
              10. E’lon joylashtirishga tayyor
            </h2>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              {brand} {model} ({year}) — ${priceUsd.toLocaleString('en-US')} · {getRegionLabel(region, lang)}
            </p>
            <button
              type="button"
              onClick={handlePublish}
              disabled={submitting}
              className="px-8 py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? '...' : editCarId ? t('sellUpdate') : t('sellPublish')}
            </button>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-[#101828] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t('sellPrev')}</span>
          </button>

          {step < 10 && (
            <button
              type="button"
              onClick={() => {
                if (validateStep(step)) setStep((s) => Math.min(10, s + 1));
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#101828] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              <span>{t('sellNext')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
