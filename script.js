const cards = {
  karadeniz: {
    title: "Karadeniz İklimi",
    photo: "🌧🌲⛰",
    features: [
      "Yıl boyunca bol yağış görülür.",
      "Yağışlar her mevsime dağılmıştır.",
      "Yazlar serin ve nemli, kışlar ılık geçer.",
      "Bitki örtüsü gür ormanlardır.",
      "Çay, fındık ve mısır gibi ürünler yetiştirilir."
    ],
    places: "Karadeniz kıyı şeridi boyunca görülür."
  },
  akdeniz: {
    title: "Akdeniz İklimi",
    photo: "☀️🌊🍊",
    features: [
      "Yazlar sıcak ve kurak geçer.",
      "Kışlar ılık ve yağışlıdır.",
      "Bitki örtüsü makidir.",
      "Turunçgiller, zeytin ve pamuk yetişir."
    ],
    places: "Akdeniz kıyıları ve Adalar Denizi kıyılarının önemli bölümünde görülür."
  },
  karasal: {
    title: "Karasal İklim",
    photo: "🌾❄️☀️",
    features: [
      "Yazlar sıcak ve kurak, kışlar soğuk ve kar yağışlıdır.",
      "Yıllık sıcaklık farkı fazladır.",
      "Bitki örtüsü bozkırdır.",
      "Tahıl tarımı yaygındır."
    ],
    places: "İç Anadolu, Güneydoğu Anadolu ve iç kesimlerde görülür."
  },
  dogu: {
    title: "Doğu Anadolu Karasal İklimi",
    photo: "🏔❄️🌾",
    features: [
      "Kışlar çok uzun, sert ve kar yağışlıdır.",
      "Yazlar kısa ve serindir.",
      "Yükselti etkisi belirgindir.",
      "Büyükbaş hayvancılık önemlidir."
    ],
    places: "Doğu Anadolu Bölgesi'nin yüksek kesimlerinde görülür."
  }
};

const cityHints = {
  "Rize": "Karadeniz iklimi, çay tarımı ve bol yağış ile ayırt edilir.",
  "Trabzon": "Karadeniz kıyısında; yağış, orman ve kıyı yerleşmeleriyle ilişkilidir.",
  "Artvin": "Doğu Karadeniz’de yer alır; dağlık yapı, yağış ve ormanlar önemlidir.",
  "Antalya": "Akdeniz iklimi, turunçgil, seracılık ve turizm ile ilişkilendirilir.",
  "Adana": "Akdeniz iklimi etkisi belirgindir; tarım ve sanayi açısından önemlidir.",
  "Ankara": "İç Anadolu’da yer alır; karasal iklim, bozkır ve başkent bilgisiyle öne çıkar.",
  "Konya": "Karasal iklim, tahıl tarımı ve geniş ovalarla KPSS’de sık geçer.",
  "Erzurum": "Yükselti ve sert karasal iklim özellikleriyle bilinir.",
  "İstanbul": "Marmara’da nüfus, ulaşım, sanayi ve boğaz konularında önemlidir.",
  "İzmir": "Adalar Denizi kıyısında; liman, sanayi, zeytin ve Akdeniz iklimiyle öne çıkar."
};

const svg = document.getElementById("turkeySvg");
const mapGroup = document.getElementById("mapGroup");
const provinceLayer = document.getElementById("provinceLayer");
const selectedCityLayer = document.getElementById("selectedCityLayer");
const turkeyClimateClip = document.getElementById("turkeyClimateClip");

let mapState = {
  scale: 1.12,
  tx: 0,
  ty: 0
};

let selectedProvince = null;
let geoBounds = null;

let pointerState = {
  isDragging: false,
  lastX: 0,
  lastY: 0,
  touches: new Map(),
  lastTouchDistance: null,
  lastTouchCenter: null
};

function loadCard(key) {
  const card = cards[key];
  document.getElementById("cardTitle").textContent = card.title;
  document.getElementById("cardPhoto").textContent = card.photo;
  document.getElementById("places").textContent = card.places;

  const features = document.getElementById("features");
  features.innerHTML = "";
  card.features.forEach(item => {
    const li = document.createElement("li");
    li.textContent = item;
    features.appendChild(li);
  });
}

function loadCity(cityName) {
  document.getElementById("cardTitle").textContent = cityName;
  document.getElementById("cardPhoto").textContent = "📍🗺️🇹🇷";
  document.getElementById("places").textContent = `${cityName} ili haritada seçili.`;

  const features = document.getElementById("features");
  features.innerHTML = "";

  const items = [
    cityHints[cityName] || `${cityName} ili seçildi. Bu il için iklim, tarım ve nüfus bilgilerini sonraki sürümde il bazlı açacağız.`,
    "Bu sürümde harita sabit yönlüdür; zoom ve sürükleme çalışır.",
    "Şehir isimleri kalabalık yapmaması için sadece tıklayınca görünür."
  ];

  items.forEach(item => {
    const li = document.createElement("li");
    li.textContent = item;
    features.appendChild(li);
  });
}

function provinceName(feature) {
  const p = feature.properties || {};
  return p.name || p.NAME_1 || p.Name || p.il_adi || p.province || p.city || "İl";
}

function flattenCoordinates(geometry) {
  const coords = [];
  const walk = (arr) => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === "number" && typeof arr[1] === "number") {
      coords.push(arr);
    } else {
      arr.forEach(walk);
    }
  };
  walk(geometry.coordinates);
  return coords;
}

function calculateBounds(features) {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;

  features.forEach(feature => {
    flattenCoordinates(feature.geometry).forEach(([lon, lat]) => {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    });
  });

  return { minLon, maxLon, minLat, maxLat };
}

function project(lon, lat) {
  const w = 1000;
  const h = 560;
  const padX = 78;
  const padY = 84;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;

  const x = padX + ((lon - geoBounds.minLon) / (geoBounds.maxLon - geoBounds.minLon)) * usableW;
  const y = padY + ((geoBounds.maxLat - lat) / (geoBounds.maxLat - geoBounds.minLat)) * usableH;
  return [x, y];
}

function ringPath(ring) {
  return ring.map(([lon, lat], index) => {
    const [x, y] = project(lon, lat);
    return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ") + " Z";
}

function geometryPath(geometry) {
  if (geometry.type === "Polygon") {
    return geometry.coordinates.map(ringPath).join(" ");
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.flatMap(poly => poly.map(ringPath)).join(" ");
  }

  return "";
}

function centroidOfFeature(feature) {
  const coords = flattenCoordinates(feature.geometry);
  let sx = 0, sy = 0;

  coords.forEach(([lon, lat]) => {
    const [x, y] = project(lon, lat);
    sx += x;
    sy += y;
  });

  return [sx / coords.length, sy / coords.length];
}

function applyTransform() {
  mapGroup.setAttribute(
    "transform",
    `translate(${mapState.tx.toFixed(2)} ${mapState.ty.toFixed(2)}) scale(${mapState.scale.toFixed(3)})`
  );
}

function clampScale(value) {
  return Math.min(3.15, Math.max(0.78, value));
}

function zoomAt(point, newScale) {
  const oldScale = mapState.scale;
  newScale = clampScale(newScale);
  if (newScale === oldScale) return;

  const ratio = newScale / oldScale;
  mapState.tx = point.x - (point.x - mapState.tx) * ratio;
  mapState.ty = point.y - (point.y - mapState.ty) * ratio;
  mapState.scale = newScale;
  applyTransform();
}

function svgCenterPoint() {
  return { x: 500, y: 280 };
}

function clearSelectedCityLabel() {
  selectedCityLayer.innerHTML = "";
}

function showClickedCityName(cityName, x, y) {
  clearSelectedCityLabel();

  const width = Math.max(82, cityName.length * 12 + 24);
  const height = 30;

  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("transform", `translate(${x} ${y - 22})`);

  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.setAttribute("x", -width / 2);
  rect.setAttribute("y", -height / 2);
  rect.setAttribute("rx", 15);
  rect.setAttribute("ry", 15);
  rect.setAttribute("width", width);
  rect.setAttribute("height", height);
  rect.setAttribute("class", "clicked-city-label-bg");

  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.setAttribute("x", 0);
  text.setAttribute("y", 1);
  text.setAttribute("class", "clicked-city-label-text");
  text.textContent = cityName;

  g.appendChild(rect);
  g.appendChild(text);
  selectedCityLayer.appendChild(g);
}

function selectProvince(path, feature) {
  if (selectedProvince) {
    selectedProvince.classList.remove("selected");
  }

  selectedProvince = path;
  selectedProvince.classList.add("selected");

  const name = provinceName(feature);
  const [x, y] = centroidOfFeature(feature);
  showClickedCityName(name, x, y);
  loadCity(name);
}

function renderTurkey(features) {
  provinceLayer.innerHTML = "";
  if (turkeyClimateClip) turkeyClimateClip.innerHTML = "";
  geoBounds = calculateBounds(features);

  features.forEach(feature => {
    const d = geometryPath(feature.geometry);

    if (turkeyClimateClip) {
      const clipPathPart = document.createElementNS("http://www.w3.org/2000/svg", "path");
      clipPathPart.setAttribute("d", d);
      turkeyClimateClip.appendChild(clipPathPart);
    }

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("class", "province");

    const name = provinceName(feature);
    path.dataset.name = name;

    path.addEventListener("click", (event) => {
      event.stopPropagation();
      selectProvince(path, feature);
    });

    const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
    title.textContent = name;
    path.appendChild(title);

    provinceLayer.appendChild(path);
  });

  applyTransform();
}

function initTurkeyMap() {
  fetch("https://cdn.jsdelivr.net/gh/alpers/Turkey-Maps-GeoJSON@master/tr-cities.json")
    .then(response => {
      if (!response.ok) throw new Error("Harita verisi alınamadı.");
      return response.json();
    })
    .then(data => renderTurkey(data.features))
    .catch(() => {
      document.querySelector(".hint").textContent = "Türkiye il haritası yüklenemedi. İnternet bağlantısı veya GeoJSON kaynağı engellenmiş olabilir.";
    });
}

function getSvgPoint(clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1000,
    y: ((clientY - rect.top) / rect.height) * 560
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function center(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

svg.addEventListener("pointerdown", (event) => {
  svg.setPointerCapture(event.pointerId);
  const p = getSvgPoint(event.clientX, event.clientY);
  pointerState.touches.set(event.pointerId, p);

  if (pointerState.touches.size === 1) {
    pointerState.isDragging = true;
    pointerState.lastX = p.x;
    pointerState.lastY = p.y;
  }

  if (pointerState.touches.size === 2) {
    const pts = [...pointerState.touches.values()];
    pointerState.lastTouchDistance = distance(pts[0], pts[1]);
    pointerState.lastTouchCenter = center(pts[0], pts[1]);
  }
});

svg.addEventListener("pointermove", (event) => {
  if (!pointerState.touches.has(event.pointerId)) return;

  const p = getSvgPoint(event.clientX, event.clientY);
  pointerState.touches.set(event.pointerId, p);

  if (pointerState.touches.size === 1 && pointerState.isDragging) {
    mapState.tx += p.x - pointerState.lastX;
    mapState.ty += p.y - pointerState.lastY;
    pointerState.lastX = p.x;
    pointerState.lastY = p.y;
    applyTransform();
  }

  if (pointerState.touches.size === 2) {
    const pts = [...pointerState.touches.values()];
    const newDistance = distance(pts[0], pts[1]);
    const newCenter = center(pts[0], pts[1]);

    if (pointerState.lastTouchDistance) {
      const scaleRatio = newDistance / pointerState.lastTouchDistance;
      mapState.scale = clampScale(mapState.scale * scaleRatio);

      if (pointerState.lastTouchCenter) {
        mapState.tx += newCenter.x - pointerState.lastTouchCenter.x;
        mapState.ty += newCenter.y - pointerState.lastTouchCenter.y;
      }

      applyTransform();
    }

    pointerState.lastTouchDistance = newDistance;
    pointerState.lastTouchCenter = newCenter;
  }
});

function pointerEnd(event) {
  pointerState.touches.delete(event.pointerId);
  pointerState.isDragging = false;

  if (pointerState.touches.size === 1) {
    const p = [...pointerState.touches.values()][0];
    pointerState.isDragging = true;
    pointerState.lastX = p.x;
    pointerState.lastY = p.y;
  }

  if (pointerState.touches.size < 2) {
    pointerState.lastTouchDistance = null;
    pointerState.lastTouchCenter = null;
  }
}

svg.addEventListener("pointerup", pointerEnd);
svg.addEventListener("pointercancel", pointerEnd);

svg.addEventListener("wheel", (event) => {
  event.preventDefault();
  const p = getSvgPoint(event.clientX, event.clientY);
  const delta = event.deltaY > 0 ? -0.08 : 0.08;
  zoomAt(p, mapState.scale + delta);
}, { passive: false });

document.getElementById("zoomInBtn").addEventListener("click", () => {
  zoomAt(svgCenterPoint(), mapState.scale + 0.14);
});

document.getElementById("zoomOutBtn").addEventListener("click", () => {
  zoomAt(svgCenterPoint(), mapState.scale - 0.14);
});

document.getElementById("resetMapBtn").addEventListener("click", () => {
  mapState = {
    scale: 1.12,
    tx: 0,
    ty: 0
  };
  applyTransform();
});

document.querySelectorAll(".nav[data-topic]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    document.getElementById("topicSelect").value = button.dataset.topic;
  });
});

document.getElementById("topicSelect").addEventListener("change", (event) => {
  const topic = event.target.value;
  document.querySelectorAll(".nav").forEach(b => {
    b.classList.toggle("active", b.dataset.topic === topic);
  });
});

document.getElementById("quizBtn").addEventListener("click", () => {
  alert("Soru aklımızda duruyor ortak. Bunu sonra ekleyeceğiz.");
});

document.querySelectorAll(".bottomCards button").forEach(button => {
  button.addEventListener("click", () => {
    alert("Bu alt başlığı sonraki adımda temiz harita üzerinde konu katmanı olarak açacağız.");
  });
});

loadCard("karadeniz");
initTurkeyMap();
