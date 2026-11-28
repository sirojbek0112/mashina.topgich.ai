import React, { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Info, RefreshCw, ScanLine, Upload, X } from 'lucide-react';
import { CarCard } from '../components/CarCard.tsx';
import { PriceComparisonChart } from '../components/PriceComparisonChart.tsx';
import { useApp } from '../context/AppContext.tsx';
import { GENERATED_CAR_IMAGES } from '../shared/constants.ts';
import type { AiRecognitionResult } from '../shared/types.ts';

export const AiSearchPage: React.FC = () => {
  const { lang, t, aiAvailable, apiFetch, navigate, notify } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [forceDemo, setForceDemo] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<AiRecognitionResult | null>(null);

  const sampleOptions = [
    { label: 'BMW M5', url: GENERATED_CAR_IMAGES.bmwM5 },
    { label: 'Mercedes GLE', url: GENERATED_CAR_IMAGES.mercedesGle },
    { label: 'BYD Han EV', url: GENERATED_CAR_IMAGES.bydHan },
    { label: 'Chevrolet Malibu', url: GENERATED_CAR_IMAGES.chevroletMalibu },
    { label: 'Porsche Taycan', url: GENERATED_CAR_IMAGES.porscheTaycan },
  ];

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError(
        lang === 'ru'
          ? 'Не удалось получить доступ к камере. Загрузите фото с устройства.'
          : lang === 'en'
            ? 'Camera access unavailable or denied. Please upload an image instead.'
            : 'Kameraga ruxsat berilmadi yoki qurilmada kamera topilmadi. Rasm yuklab sinab ko‘ring.'
      );
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    setPreviewUrl(dataUrl);
    runRecognition({ imageBase64: dataUrl });
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      runRecognition({ file, hint: file.name });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSampleClick = (url: string, label: string) => {
    setPreviewUrl(url);
    runRecognition({ sampleImageUrl: url, hint: label });
  };

  const runRecognition = async (payload: {
    file?: File;
    imageBase64?: string;
    sampleImageUrl?: string;
    hint?: string;
  }) => {
    setAnalyzing(true);
    setErrorMsg('');
    setResult(null);

    try {
      let data: AiRecognitionResult;
      if (payload.file) {
        const form = new FormData();
        form.append('image', payload.file);
        form.append('lang', lang);
        form.append('forceDemo', String(forceDemo || !aiAvailable));
        if (payload.hint) form.append('hint', payload.hint);
        data = await apiFetch<AiRecognitionResult>('/api/ai/recognize', {
          method: 'POST',
          body: form,
        });
      } else {
        data = await apiFetch<AiRecognitionResult>('/api/ai/recognize', {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: payload.imageBase64,
            sampleImageUrl: payload.sampleImageUrl,
            hint: payload.hint,
            lang,
            forceDemo: forceDemo || !aiAvailable,
          }),
        });
      }
      setResult(data);
    } catch (err: any) {
      setErrorMsg(err.message);
      notify(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      {/* Header & Mode Indicator */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#101828] tracking-tight">
            {t('aiPageTitle')}
          </h1>
          <p className="mt-2 text-base text-[#64748B]">{t('aiPageSubtitle')}</p>
        </div>

        {/* Explicit Real AI vs Demo Mode Control */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#101828]">
            <Info className={`w-4 h-4 ${aiAvailable && !forceDemo ? 'text-[#2563EB]' : 'text-amber-600'}`} />
            <span>{aiAvailable && !forceDemo ? t('aiLiveMode') : t('aiDemoMode')}</span>
          </div>

          {aiAvailable && (
            <button
              type="button"
              onClick={() => setForceDemo((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                forceDemo
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-[#64748B] hover:text-[#101828]'
              }`}
            >
              {t('aiToggleDemo')}
            </button>
          )}
        </div>
      </div>

      {/* Explicit Demo Notice Banner when API unavailable or Demo mode toggled */}
      {(!aiAvailable || forceDemo) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-3.5 flex items-start gap-3 text-sm text-amber-900">
          <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">{t('aiDemoMode')}: </span>
            <span>{t('aiDemoExplain')}</span>
          </div>
        </div>
      )}

      {/* Upload / Camera / Sample Input Zone */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Capture & Preview Panel */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-6 space-y-5">
          {/* Hidden file inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          {/* Preview or Camera Stream */}
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F7FB] border border-slate-200/80 flex items-center justify-center">
            {cameraOpen ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-4 bottom-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold shadow-md cursor-pointer"
                  >
                    {t('aiCaptureBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3.5 py-2.5 rounded-xl bg-white/90 text-[#101828] text-xs font-semibold cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : previewUrl ? (
              <>
                <img
                  src={previewUrl}
                  alt="Selected vehicle"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {analyzing && (
                  <div className="absolute inset-0 bg-[#101828]/50 backdrop-blur-[2px] flex flex-col items-center justify-center text-white p-4">
                    <div className="w-full max-w-xs h-0.5 bg-[#2563EB] shadow-[0_0_16px_#2563EB] animate-scan-beam mb-4" />
                    <RefreshCw className="w-6 h-6 animate-spin mb-2" />
                    <span className="text-sm font-medium">{t('aiAnalyzing')}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center p-6">
                <ScanLine className="w-10 h-10 text-[#2563EB] mx-auto mb-3" />
                <p className="text-sm font-medium text-[#101828]">
                  {lang === 'ru'
                    ? 'Загрузите фото автомобиля'
                    : lang === 'en'
                      ? 'Upload or capture a vehicle photo'
                      : 'Avtomobil suratini yuklang yoki kamerada oling'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">JPG, PNG, WEBP · Max 8 MB</p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {cameraError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('aiUploadBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F7FB] hover:bg-slate-200/70 text-[#101828] border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 shrink-0 text-[#2563EB]" />
              <span className="truncate">{t('aiGalleryBtn')}</span>
            </button>

            <button
              type="button"
              onClick={cameraOpen ? stopCamera : startCamera}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F7FB] hover:bg-slate-200/70 text-[#101828] border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0 text-[#2563EB]" />
              <span className="truncate">{cameraOpen ? t('aiCancelCamera') : t('aiCameraBtn')}</span>
            </button>
          </div>

          {/* 1-Click Sample Photos */}
          <div className="pt-4 border-t border-slate-100">
            <div className="text-xs font-medium text-[#64748B] mb-2.5">{t('aiSampleLabel')}</div>
            <div className="grid grid-cols-5 gap-2">
              {sampleOptions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleSampleClick(item.url, item.label)}
                  title={item.label}
                  className="group relative aspect-square rounded-lg overflow-hidden border border-slate-200 hover:border-[#2563EB] transition-all cursor-pointer"
                >
                  <img
                    src={item.url}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Structured AI Recognition Output */}
        <div className="lg:col-span-7 space-y-6">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {analyzing ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-6 animate-pulse">
              <div className="h-6 w-56 bg-slate-200 rounded" />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="h-16 bg-slate-100 rounded-xl" />
                ))}
              </div>
              <div className="h-24 bg-slate-100 rounded-xl" />
            </div>
          ) : result ? (
            <>
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-medium text-[#64748B]">
                      {result.mode === 'live_ai' ? t('aiLiveMode') : t('aiDemoMode')}
                    </div>
                    <h2 className="font-display text-2xl font-extrabold text-[#101828] mt-0.5">
                      {result.brand} {result.model}
                    </h2>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-[#64748B]">{t('aiConfidence')}</div>
                    <div className="font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                      {result.confidence}%
                    </div>
                  </div>
                </div>

                {/* Vehicle Attributes Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiBrand')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828]">{result.brand}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiModel')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828]">{result.model}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiYear')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828] tabular-nums">
                      {result.yearRange || result.estimatedYear}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiBodyType')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828]">{result.bodyType}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiFuelType')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828]">{result.fuelType}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F7FB]">
                    <div className="text-xs text-[#64748B]">{t('aiColor')}</div>
                    <div className="mt-1 font-display font-bold text-[#101828]">{result.color}</div>
                  </div>
                </div>

                {/* Exterior Analysis */}
                <div>
                  <h3 className="text-sm font-semibold text-[#101828]">{t('aiAnalysisTitle')}</h3>
                  <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">{result.exteriorAnalysis}</p>
                </div>

                {/* Similar Models */}
                {result.similarModels.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-[#64748B] mb-2">{t('aiSimilarModels')}</div>
                      <div className="flex flex-wrap gap-2">
                        {result.similarModels.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => navigate('marketplace', { filters: { q: m } })}
                            className="px-3 py-1.5 rounded-lg bg-[#F5F7FB] hover:bg-[#2563EB] hover:text-white text-xs font-medium text-[#101828] transition-colors cursor-pointer"
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('marketplace', { filters: { brand: result.brand } })}
                      className="px-4 py-2.5 rounded-xl bg-[#101828] text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t('viewAllCars')}
                    </button>
                  </div>
                )}
              </div>

              {/* Price Comparison */}
              <PriceComparisonChart
                stats={result.priceComparison}
                currentPriceUsd={result.estimatedMarketPriceUsd}
              />
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center">
              <ScanLine className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-[#101828]">
                {lang === 'ru'
                  ? 'Готов к распознаванию'
                  : lang === 'en'
                    ? 'Ready for AI Vehicle Analysis'
                    : 'Avtomobilni aniqlashga tayyor'}
              </h2>
              <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto">
                {lang === 'ru'
                  ? 'Загрузите фотографию слева или выберите один из готовых примеров.'
                  : lang === 'en'
                    ? 'Upload a photo on the left or pick any sample vehicle to run recognition and price comparison.'
                    : "Chap tomondan rasm yuklang, kamera bilan oling yoki tezkor namuna suratlaridan birini bosing."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Matched Marketplace Listings */}
      {result && result.matchedListings.length > 0 && (
        <section className="pt-4">
          <div className="flex items-baseline justify-between mb-6">
            <h2 className="font-display text-2xl font-bold text-[#101828]">
              {t('aiMatchedListings')} ({result.matchedListings.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {result.matchedListings.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
