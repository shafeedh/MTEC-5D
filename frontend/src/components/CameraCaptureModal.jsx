import React, { useState, useRef, useEffect } from 'react';
import { Camera, RefreshCw, Check, X, Upload, FlipHorizontal, AlertCircle } from 'lucide-react';
import { getCameraStream, stopCameraStream, captureFrameFromVideo } from '../services/camera';

export default function CameraCaptureModal({ isOpen, onClose, onImageCaptured }) {
  const [stream, setStream] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraError, setCameraError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && !capturedImage) {
      startCamera(facingMode);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode]);

  const startCamera = async (mode) => {
    setIsLoading(true);
    setCameraError(null);
    try {
      if (stream) {
        stopCameraStream(stream);
      }
      const mediaStream = await getCameraStream(mode);
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error('Camera error:', err);
      setCameraError('Unable to access device camera. Please check camera permissions or upload an image from your gallery.');
    } finally {
      setIsLoading(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stopCameraStream(stream);
      setStream(null);
    }
  };

  const handleCapture = () => {
    if (videoRef.current) {
      const dataUrl = captureFrameFromVideo(videoRef.current);
      if (dataUrl) {
        setCapturedImage(dataUrl);
        stopCamera();
      }
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (capturedImage) {
      onImageCaptured(capturedImage);
      handleClose();
    }
  };

  const handleClose = () => {
    stopCamera();
    setCapturedImage(null);
    setCameraError(null);
    onClose();
  };

  const toggleCamera = () => {
    setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result;
        if (dataUrl) {
          setCapturedImage(dataUrl);
          stopCamera();
        }
      };
      reader.readAsDataURL(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-lg bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-800 flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 text-white shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-sky-400" />
            <span className="font-bold text-base">Capture Packaging</span>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder / Preview Body */}
        <div className="relative flex-1 bg-black flex items-center justify-center min-h-[220px] sm:min-h-[360px] overflow-hidden">
          {capturedImage ? (
            <div className="relative w-full h-full flex items-center justify-center p-2">
              <img
                src={capturedImage}
                alt="Captured card packaging"
                className="max-h-[50vh] w-auto object-contain rounded-xl border border-slate-700 shadow-lg"
              />
              <div className="absolute top-4 left-4 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                Snapshot Ready
              </div>
            </div>
          ) : cameraError ? (
            <div className="p-6 text-center text-slate-300 max-w-sm">
              <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
              <p className="text-sm mb-4 leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-medium text-sm transition"
              >
                <Upload className="w-4 h-4" />
                Select Photo from Gallery
              </button>
            </div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover max-h-[55vh]"
              />

              {/* Viewfinder Framing Guidelines for Card Packaging */}
              <div className="absolute inset-8 pointer-events-none border-2 border-dashed border-sky-400/60 rounded-2xl flex flex-col justify-between p-4">
                <div className="flex justify-between items-start">
                  <div className="w-6 h-6 border-t-4 border-l-4 border-sky-400 rounded-tl"></div>
                  <div className="w-6 h-6 border-t-4 border-r-4 border-sky-400 rounded-tr"></div>
                </div>
                <div className="text-center">
                  <span className="bg-slate-900/80 backdrop-blur-sm text-sky-200 text-xs px-3 py-1.5 rounded-full border border-sky-500/30">
                    Align printed phone models inside frame
                  </span>
                </div>
                <div className="flex justify-between items-end">
                  <div className="w-6 h-6 border-b-4 border-l-4 border-sky-400 rounded-bl"></div>
                  <div className="w-6 h-6 border-b-4 border-r-4 border-sky-400 rounded-br"></div>
                </div>
              </div>

              {/* Flip camera control */}
              <button
                type="button"
                onClick={toggleCamera}
                className="absolute top-4 right-4 p-2.5 rounded-full bg-slate-900/70 hover:bg-slate-800 text-white backdrop-blur-md border border-slate-700 shadow-lg"
                title="Switch Camera"
              >
                <FlipHorizontal className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 bg-slate-900 border-t border-slate-800">
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
          />

          {capturedImage ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-700 text-slate-300 font-semibold hover:bg-slate-800 transition active:scale-95 text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Retake Photo
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition active:scale-95 shadow-lg shadow-emerald-900/40 text-sm"
              >
                <Check className="w-4 h-4" />
                Use Photo
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs sm:text-sm font-medium transition"
              >
                <Upload className="w-4 h-4 text-sky-400" />
                <span>Device Gallery</span>
              </button>

              <button
                type="button"
                onClick={handleCapture}
                disabled={Boolean(cameraError || isLoading)}
                className="relative flex items-center justify-center w-16 h-16 rounded-full bg-white text-slate-900 shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40"
              >
                <div className="w-12 h-12 rounded-full border-2 border-slate-900 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-sky-500"></div>
                </div>
              </button>

              <div className="w-24 text-right">
                <span className="text-xs text-slate-500">Tap to snap</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
