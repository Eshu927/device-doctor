const scanBtn = document.getElementById("scanBtn");
const scanStatus = document.getElementById("scanStatus");
const reportList = document.getElementById("reportList");
const scoreText = document.getElementById("scoreText");
const scoreBar = document.getElementById("scoreBar");
const copyBtn = document.getElementById("copyBtn");

// File checker elements
const fileInput = document.getElementById("fileInput");
const fileResults = document.getElementById("fileResults");

// Elements for device specs
const batteryValue = document.getElementById("batteryValue");
const batterySub = document.getElementById("batterySub");
const ramValue = document.getElementById("ramValue");
const ramSub = document.getElementById("ramSub");
const cpuValue = document.getElementById("cpuValue");
const netValue = document.getElementById("netValue");
const netSub = document.getElementById("netSub");
const storageValue = document.getElementById("storageValue");
const storageSub = document.getElementById("storageSub");
const screenValue = document.getElementById("screenValue");
const screenSub = document.getElementById("screenSub");
const osValue = document.getElementById("osValue");
const browserSub = document.getElementById("browserSub");

// Hardware test buttons
const vibrateBtn = document.getElementById("vibrateBtn");
const soundBtn = document.getElementById("soundBtn");
const pixelBtn = document.getElementById("pixelBtn");
const pixelOverlay = document.getElementById("pixelOverlay");
const pixelHint = document.getElementById("pixelHint");

let latestReportText = "";

// Helper: Add report card
function addReport(type, text) {
  const div = document.createElement("div");
  div.className = `report-item ${type}`;
  div.textContent = text;
  reportList.appendChild(div);
  latestReportText += `- ${text}\n`;
}

// Helper: Detect OS & Browser
function getSystemInfo() {
  const ua = navigator.userAgent;
  let os = "Unknown OS";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows PC";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg/i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = "Google Chrome";
  else if (/Firefox/i.test(ua)) browser = "Mozilla Firefox";
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  return { os, browser };
}

// Helper: Format file size
function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// Helper: Read first 4 bytes (Magic Bytes)
function readMagicBytes(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = (e) => {
      const arr = new Uint8Array(e.target.result);
      let hex = "";
      for (let i = 0; i < arr.length; i++) {
        hex += arr[i].toString(16).padStart(2, "0").toUpperCase();
      }
      resolve(hex);
    };
    reader.onerror = () => resolve("");
    reader.readAsArrayBuffer(file.slice(0, 4));
  });
}

// Helper: Check if image is broken
function checkImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: true, info: `${img.width}×${img.height}px` });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: false, info: "Image cannot be decoded (corrupt)" });
    };
    img.src = url;
  });
}

// Helper: Check if video is playable
function checkVideo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const vid = document.createElement("video");
    vid.preload = "metadata";
    vid.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (!vid.duration || isNaN(vid.duration)) {
        resolve({ ok: false, info: "Video metadata missing or corrupt" });
      } else {
        resolve({ ok: true, info: `Duration: ${vid.duration.toFixed(1)}s` });
      }
    };
    vid.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: false, info: "Video format broken or unplayable" });
    };
    vid.src = url;
  });
}

// File Input Listener
fileInput.addEventListener("change", async (e) => {
  const files = Array.from(e.target.files);
  fileResults.innerHTML = "";
  if (files.length === 0) {
    fileResults.innerHTML = '<p class="empty-msg">No files selected yet.</p>';
    return;
  }

  for (const file of files) {
    const item = document.createElement("div");
    item.className = "file-item";
    const ext = file.name.split(".").pop().toLowerCase();
    let statusClass = "ok";
    let statusText = "OK - Looks healthy";

    if (file.size === 0) {
      statusClass = "bad";
      statusText = "CORRUPT - Empty file (0 Bytes)";
    } else {
      const hex = await readMagicBytes(file);

      // Header checks for common types
      if ((ext === "jpg" || ext === "jpeg") && !hex.startsWith("FFD8FF")) {
        statusClass = "bad";
        statusText = "CORRUPT - Invalid JPG header (fake or damaged)";
      } else if (ext === "png" && !hex.startsWith("89504E47")) {
        statusClass = "bad";
        statusText = "CORRUPT - Invalid PNG header";
      } else if (ext === "pdf" && !hex.startsWith("25504446")) {
        statusClass = "bad";
        statusText = "CORRUPT - Invalid PDF header";
      } else if ((ext === "zip" || ext === "apk") && !hex.startsWith("504B")) {
        statusClass = "bad";
        statusText = `CORRUPT - Invalid ${ext.toUpperCase()} archive header`;
      } else if (file.type.startsWith("image/")) {
        const res = await checkImage(file);
        statusClass = res.ok ? "ok" : "bad";
        statusText = res.ok ? `OK - Valid image (${res.info})` : `CORRUPT - ${res.info}`;
      } else if (file.type.startsWith("video/")) {
        const res = await checkVideo(file);
        statusClass = res.ok ? "ok" : "bad";
        statusText = res.ok ? `OK - Playable video (${res.info})` : `CORRUPT - ${res.info}`;
      } else if (!hex) {
        statusClass = "warn";
        statusText = "WARNING - Could not read file bytes";
      }
    }

    item.classList.add(statusClass);
    item.innerHTML = `
      <div class="file-name">${file.name}</div>
      <div class="file-meta">${formatBytes(file.size)} &bull; ${statusText}</div>
    `;
    fileResults.appendChild(item);
  }
});

// Main Scan Function
async function scanDevice() {
  scanBtn.disabled = true;
  copyBtn.disabled = true;
  scanStatus.textContent = "Scanning device, please wait...";
  reportList.innerHTML = "";
  latestReportText = "Device Doctor Diagnostic Report:\n";

  await new Promise((r) => setTimeout(r, 500));

  let score = 100;
  let issuesFound = 0;

  // 1. OS & Browser
  const sys = getSystemInfo();
  osValue.textContent = sys.os;
  browserSub.textContent = `Running on ${sys.browser}`;
  latestReportText += `OS: ${sys.os} (${sys.browser})\n`;

  // 2. Screen Info
  const width = window.screen.width;
  const height = window.screen.height;
  const ratio = Number(window.devicePixelRatio.toFixed(1));
  screenValue.textContent = `${width} × ${height}`;
  screenSub.textContent = `Pixel Ratio: ${ratio}x`;
  latestReportText += `Screen: ${width}x${height} (${ratio}x)\n`;

  // 3. CPU Cores
  const cores = navigator.hardwareConcurrency || "Unknown";
  cpuValue.textContent = cores !== "Unknown" ? `${cores} Cores` : "N/A";
  latestReportText += `CPU: ${cpuValue.textContent}\n`;
  if (typeof cores === "number" && cores <= 2) {
    score -= 15;
    addReport("warn", "CPU Warning: Low processor cores. Heavy apps or games may run slow.");
    issuesFound++;
  }

  // 4. RAM (Approx)
  const ram = navigator.deviceMemory;
  if (ram) {
    ramValue.textContent = `${ram} GB+`;
    ramSub.textContent = "Approx. browser limit";
    latestReportText += `RAM: ${ram} GB+\n`;
    if (ram <= 2) {
      score -= 25;
      addReport("danger", "Low RAM: Device memory is limited. Avoid running too many background apps.");
      issuesFound++;
    } else if (ram <= 4) {
      score -= 10;
      addReport("warn", "Moderate RAM: Good for daily use, but heavy multitasking may cause lag.");
      issuesFound++;
    } else {
      addReport("good", `RAM Healthy: ${ram} GB+ memory is great for smooth performance.`);
    }
  } else {
    ramValue.textContent = "N/A";
    ramSub.textContent = "Not supported by browser";
  }

  // 5. Network Status
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!navigator.onLine) {
    score -= 20;
    netValue.textContent = "Offline";
    netSub.textContent = "No internet";
    latestReportText += `Network: Offline\n`;
    addReport("danger", "Internet Disconnected: Your mobile data or Wi-Fi is turned off.");
    issuesFound++;
  } else if (conn) {
    const type = conn.effectiveType ? conn.effectiveType.toUpperCase() : "Online";
    const speed = conn.downlink ? `${conn.downlink} Mbps` : "Checking...";
    netValue.textContent = type;
    netSub.textContent = `Speed: ~${speed}`;
    latestReportText += `Network: ${type} (~${speed})\n`;

    if (conn.effectiveType === "2g" || conn.effectiveType === "slow-2g") {
      score -= 15;
      addReport("danger", "Very Slow Network: Try toggling Airplane mode or moving to a better signal area.");
      issuesFound++;
    } else if (conn.effectiveType === "3g") {
      score -= 8;
      addReport("warn", "Medium Network (3G): Videos and large files may take longer to load.");
      issuesFound++;
    } else {
      addReport("good", `Network Strong: Your ${type} connection is working well.`);
    }
  } else {
    netValue.textContent = "Online";
    netSub.textContent = "Connected";
  }

  // 6. Battery Status
  if ("getBattery" in navigator) {
    try {
      const battery = await navigator.getBattery();
      const level = Math.round(battery.level * 100);
      batteryValue.textContent = `${level}%`;
      batterySub.textContent = battery.charging ? "Charging" : "Not charging";
      latestReportText += `Battery: ${level}% (${battery.charging ? "Charging" : "Not charging"})\n`;

      if (level <= 15 && !battery.charging) {
        score -= 25;
        addReport("danger", `Battery Critical (${level}%): Plug in your charger now and turn on Battery Saver.`);
        issuesFound++;
      } else if (level <= 30 && !battery.charging) {
        score -= 10;
        addReport("warn", `Battery Low (${level}%): Consider charging before heading out.`);
        issuesFound++;
      } else {
        addReport("good", `Battery Okay (${level}%): ${battery.charging ? "Currently charging." : "Good level for regular use."}`);
      }
    } catch (e) {
      batteryValue.textContent = "N/A";
      batterySub.textContent = "Access blocked";
    }
  } else {
    batteryValue.textContent = "N/A";
    batterySub.textContent = "Not supported by browser";
  }

  // 7. App Storage Estimate
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const usedMB = (est.usage / (1024 * 1024)).toFixed(1);
      const quotaGB = (est.quota / (1024 * 1024 * 1024)).toFixed(1);
      const percentUsed = est.quota ? ((est.usage / est.quota) * 100).toFixed(1) : 0;

      storageValue.textContent = usedMB === "0.0" ? "Clean (<1 MB)" : `${usedMB} MB`;
      storageSub.textContent = `Out of ~${quotaGB} GB web limit`;
      latestReportText += `App Storage: ${storageValue.textContent} / ~${quotaGB} GB\n`;

      if (percentUsed > 85) {
        score -= 10;
        addReport("warn", `Browser Storage High (${percentUsed}% used): Consider clearing your browser cache.`);
        issuesFound++;
      } else {
        addReport("good", "App Storage Healthy: Plenty of browser storage space available.");
      }
    } catch (e) {
      storageValue.textContent = "N/A";
      storageSub.textContent = "Estimate failed";
    }
  } else {
    storageValue.textContent = "N/A";
    storageSub.textContent = "Not supported";
  }

  // Update Health Score Bar
  score = Math.max(0, Math.min(100, score));
  scoreText.textContent = `${score} / 100`;
  scoreBar.style.width = `${score}%`;
  if (score >= 80) {
    scoreBar.style.backgroundColor = "#22c55e";
  } else if (score >= 55) {
    scoreBar.style.backgroundColor = "#f59e0b";
  } else {
    scoreBar.style.backgroundColor = "#ef4444";
  }
  latestReportText = `Health Score: ${score}/100\n` + latestReportText;

  if (issuesFound === 0) {
    addReport("good", "All Clear: Based on this scan, your device looks healthy!");
  }

  scanStatus.textContent = `Last scan: ${new Date().toLocaleTimeString()}`;
  scanBtn.disabled = false;
  copyBtn.disabled = false;
  scanBtn.textContent = "Scan Again";
}

// Hardware Test 1: Vibration
vibrateBtn.addEventListener("click", () => {
  if ("vibrate" in navigator) {
    navigator.vibrate([200, 100, 200]);
  } else {
    alert("Vibration is not supported on this device/browser.");
  }
});

// Hardware Test 2: Speaker Beep (Web Audio API)
soundBtn.addEventListener("click", () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 350);
  } catch (e) {
    alert("Audio test failed or blocked by browser.");
  }
});

// Hardware Test 3: Dead Pixel Screen Check
const colors = ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"];
let colorIndex = 0;

pixelBtn.addEventListener("click", () => {
  colorIndex = 0;
  pixelOverlay.style.backgroundColor = colors[colorIndex];
  pixelHint.style.display = "block";
  pixelOverlay.classList.remove("hidden");
});

pixelOverlay.addEventListener("click", () => {
  colorIndex++;
  pixelHint.style.display = "none";
  if (colorIndex >= colors.length) {
    pixelOverlay.classList.add("hidden");
  } else {
    pixelOverlay.style.backgroundColor = colors[colorIndex];
  }
});

// Copy Report Button
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(latestReportText);
    const oldText = copyBtn.textContent;
    copyBtn.textContent = "Copied!";
    setTimeout(() => (copyBtn.textContent = oldText), 1500);
  } catch (e) {
    alert("Could not copy automatically.");
  }
});

// Scan Button Click
scanBtn.addEventListener("click", scanDevice);
