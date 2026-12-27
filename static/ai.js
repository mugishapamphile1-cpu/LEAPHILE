/* LEAPHILE AI layer: loads TensorFlow.js + Teachable Machine, runs your models, controls cameras. */
window.LP = window.LP || {};

(() => {
  // Compatible pair for Teachable Machine image exports. Second address is a backup.
  const LIBRARIES = [
    { check: () => window.tf, urls: [
      "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@1.7.4/dist/tf.min.js",
      "https://unpkg.com/@tensorflow/tfjs@1.7.4/dist/tf.min.js"] },
    { check: () => window.tmImage, urls: [
      "https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js",
      "https://unpkg.com/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js"] },
  ];
  const models = {};          // crop -> Promise of a loaded model
  let libraries = null;

  function addScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => { script.remove(); reject(new Error(url)); };
      const timer = setTimeout(fail, 20000);
      script.src = url;
      script.onload = () => { clearTimeout(timer); resolve(); };
      script.onerror = () => { clearTimeout(timer); fail(); };
      document.head.appendChild(script);
    });
  }

  function loadLibraries() {
    libraries = libraries || (async () => {
      for (const lib of LIBRARIES) {
        for (const url of lib.urls) {
          if (lib.check()) break;
          try { await addScript(url); } catch (e) { console.warn("Could not load", e.message); }
        }
        if (!lib.check()) throw new Error("The AI library could not be downloaded. Check your internet connection and try again.");
      }
    })().catch(error => { libraries = null; throw error; });
    return libraries;
  }

  function loadModel(crop) {
    models[crop] = models[crop] || (async () => {
      await loadLibraries();
      try {
        return await window.tmImage.load(`/models/${crop}/model.json`, `/models/${crop}/metadata.json`);
      } catch (error) {
        console.error(error);
        throw new Error(`The ${crop} model could not be loaded. Check that model.json, metadata.json and weights.bin are in models/${crop}/ (${error.message}).`);
      }
    })().catch(error => { delete models[crop]; throw error; });
    return models[crop];
  }

  /* Draws any image or video frame onto a canvas of at most `max` pixels. */
  function toCanvas(source, max = 1024) {
    const w = source.naturalWidth || source.videoWidth || source.width;
    const h = source.naturalHeight || source.videoHeight || source.height;
    if (!w || !h) throw new Error("The picture is empty. Please try again.");
    const scale = Math.min(1, max / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) return reject(new Error("Choose an image file (JPG, PNG or WEBP)."));
      if (file.size > 20 * 1024 * 1024) return reject(new Error("That image is larger than 20 MB."));
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); try { resolve(toCanvas(image)); } catch (e) { reject(e); } };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This image could not be opened. Try a JPG or PNG (iPhone HEIC files may not work).")); };
      image.src = url;
    });
  }

  async function predict(crop, canvas) {
    const model = await loadModel(crop);
    const output = await model.predict(canvas);      // the library centre-crops to a square
    return output.map(p => ({ label: p.className, probability: Math.min(1, Math.max(0, p.probability)) }));
  }

  const thumbnail = canvas => toCanvas(canvas, 220).toDataURL("image/jpeg", 0.72);

  /* ---------- camera ---------- */
  const active = new Set();

  function cameraMessage(error) {
    const messages = {
      NotAllowedError: "Camera permission was denied. Click the camera icon in the address bar, choose Allow, then try again. On Windows also check Settings > Privacy & security > Camera.",
      NotFoundError: "No camera was found on this device.",
      NotReadableError: "The camera is busy. Close other apps using it (Zoom, Teams, Camera) and try again.",
      OverconstrainedError: "That camera is not available. Choose another one.",
      SecurityError: "The browser blocked the camera for security reasons.",
    };
    return messages[error.name] || `The camera could not start: ${error.message}`;
  }

  class Camera {
    constructor(video) { this.video = video; this.stream = null; this.request = 0; active.add(this); }

    async start(choice) {
      this.stop();
      const request = this.request;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Live camera needs a modern browser on http://127.0.0.1:8000 or an HTTPS address. Use the photo option instead.");
      }
      const video = ["user", "environment"].includes(choice)
        ? { facingMode: { ideal: choice } } : { deviceId: { exact: choice } };
      video.width = { ideal: 1280 };
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ video, audio: false }); }
      catch (error) { throw new Error(cameraMessage(error)); }
      // The user may have pressed Stop or left the page while the permission box was open.
      if (request !== this.request) { stream.getTracks().forEach(t => t.stop()); return false; }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play().catch(() => {});
      return true;
    }

    capture() {
      if (!this.stream || !this.video.videoWidth) throw new Error("The camera is not ready yet. Wait a moment and try again.");
      return toCanvas(this.video);
    }

    stop() {
      this.request++;
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
      this.video.srcObject = null;
    }
  }

  async function listCameras() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput" && d.deviceId && d.label);
  }

  LP.ai = { loadModel, predict, readImage, thumbnail, Camera, listCameras };
})();
