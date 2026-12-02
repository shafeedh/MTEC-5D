/**
 * Camera Service for Mobile Packaging Photography
 * Uses HTML5 navigator.mediaDevices with rear/front switching and canvas capture
 */

export async function getCameraStream(facingMode = 'environment') {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera API is not supported on this browser or connection is not HTTPS/localhost.');
  }

  const constraints = {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1920 },
      height: { ideal: 1080 }
    }
  };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    // Fallback without strict resolution constraints
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facingMode } }
    });
  }
}

export function stopCameraStream(stream) {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
  }
}

export function captureFrameFromVideo(videoElement, quality = 0.88) {
  if (!videoElement) return null;

  const width = videoElement.videoWidth || 1280;
  const height = videoElement.videoHeight || 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoElement, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', quality);
}
