// script.js - Weather app (tiếng Việt) với min/max mỗi ngày + toggle đơn vị
// API key (bạn đã cung cấp)
const apiKey = '5480a859398ea9c1635e01e72d78c2c1';

// Các endpoint của OpenWeatherMap
const GEO_API_URL = 'https://api.openweathermap.org/geo/1.0/direct';
const WEATHER_API_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_API_URL = 'https://api.openweathermap.org/data/2.5/forecast';

/* -------------------------
   Lấy phần tử DOM cần dùng
   - form: form tìm kiếm
   - cityInput: input nhập tên thành phố
   - resultDiv: container hiển thị kết quả
   - currentLocationBtn: nút "Vị trí hiện tại"
   - unitCBtn / unitFBtn: nút toggle đơn vị
------------------------- */
const form = document.getElementById('weather-form');
const cityInput = document.getElementById('city-input');
const resultDiv = document.getElementById('weather-result');
const currentLocationBtn = document.getElementById('current-location-btn');
const unitCBtn = document.getElementById('unit-c');
const unitFBtn = document.getElementById('unit-f');

/* -------------------------
   State ứng dụng (ở client)
   - units: 'metric' hoặc 'imperial' (lưu vào localStorage)
   - unitSymbol: ký hiệu °C hoặc °F để hiển thị
   - lastCoords: lưu tọa độ gần nhất (để refetch khi đổi đơn vị)
------------------------- */
let units = localStorage.getItem('weather_units') || 'metric'; // mặc định metric
let unitSymbol = units === 'metric' ? '°C' : '°F';
let lastCoords = null; // { lat, lon, label }

/* -------------------------
   Hàm initUnitUI: set state UI cho nút toggle (active)
   - Gọi khi khởi tạo hoặc khi đổi units
------------------------- */
function initUnitUI() {
  if (units === 'metric') {
    unitCBtn.classList.add('active');
    unitFBtn.classList.remove('active');
  } else {
    unitFBtn.classList.add('active');
    unitCBtn.classList.remove('active');
  }
}
initUnitUI();

/* -------------------------
   Sự kiện submit form:
   - Ngăn reload trang (preventDefault)
   - Lấy city từ input, gọi geocoding
------------------------- */
form.addEventListener('submit', function (event) {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) return;
  resultDiv.innerHTML = '<p>Đang tìm kiếm địa điểm…</p>';
  fetchGeocoding(city);
});

/* -------------------------
   Sự kiện "Vị trí hiện tại":
   - Sử dụng navigator.geolocation để lấy lat/lon
   - Lưu lastCoords để có thể refetch khi đổi đơn vị
   - Xử lý lỗi (người dùng từ chối quyền, hoặc trình duyệt không hỗ trợ)
------------------------- */
currentLocationBtn.addEventListener('click', function () {
  if (!navigator.geolocation) {
    resultDiv.innerHTML = '<p class="error">Trình duyệt không hỗ trợ vị trí.</p>';
    return;
  }
  resultDiv.innerHTML = '<p>Đang lấy vị trí hiện tại…</p>';
  navigator.geolocation.getCurrentPosition(
    position => {
      const { latitude, longitude } = position.coords;
      const label = 'Vị trí hiện tại của bạn';
      lastCoords = { lat: latitude, lon: longitude, label };
      fetchWeatherAndForecast(latitude, longitude, label);
    },
    error => {
      // error.code có thể là PERMISSION_DENIED, POSITION_UNAVAILABLE, TIMEOUT
      resultDiv.innerHTML = `<p class="error">Không thể lấy vị trí: ${error.message}</p>`;
    }
  );
});

/* -------------------------
   Unit toggle:
   - Khi người dùng bấm, gọi setUnits()
   - setUnits: lưu localStorage, update UI, refetch nếu cần
------------------------- */
unitCBtn.addEventListener('click', () => setUnits('metric'));
unitFBtn.addEventListener('click', () => setUnits('imperial'));

function setUnits(newUnits) {
  if (newUnits === units) return; // không đổi
  units = newUnits;
  unitSymbol = units === 'metric' ? '°C' : '°F';
  localStorage.setItem('weather_units', units);
  initUnitUI();

  // Nếu trước đó đã có tọa độ, refetch dữ liệu với đơn vị mới
  if (lastCoords) {
    fetchWeatherAndForecast(lastCoords.lat, lastCoords.lon, lastCoords.label);
  }
}

/* -------------------------
   fetchGeocoding(city)
   - Gọi OpenWeatherMap Geocoding API để chuyển 'city name' -> danh sách location có lat/lon
   - Vì có thể có nhiều kết quả (ví dụ "London"), ta hiển thị list để user chọn
   - URL: GEO_API_URL?q=...&limit=5&appid=APIKEY
------------------------- */
function fetchGeocoding(city) {
  const url = `${GEO_API_URL}?q=${encodeURIComponent(city)}&limit=5&appid=${apiKey}`;

  fetch(url)
    .then(response => {
      if (!response.ok) {
        // Ví dụ: 401 (invalid key), 429 (rate limit), 500 (server error)
        throw new Error(`Lỗi API định vị: ${response.status} ${response.statusText}`);
      }
      return response.json();
    })
    .then(locations => {
      // Nếu API trả mảng rỗng, báo user
      if (!Array.isArray(locations) || locations.length === 0) {
        resultDiv.innerHTML = `<p class="error">Không tìm thấy địa điểm cho "${city}".</p>`;
        return;
      }
      // Hiển thị danh sách location để user chọn
      displayLocationList(locations);
    })
    .catch(err => {
      console.error('fetchGeocoding error:', err);
      resultDiv.innerHTML = `<p class="error">${err.message}</p>`;
    });
}

/* -------------------------
   displayLocationList(locations)
   - Thể hiện các kết quả geocoding dưới dạng danh sách có thể click
   - Mỗi item lưu lat/lon và gọi fetchWeatherAndForecast khi click
   - Format label: "Name, state?, country (lat, lon)"
------------------------- */
function displayLocationList(locations) {
  resultDiv.innerHTML = `<h3>Chọn địa điểm</h3>`;
  const ul = document.createElement('ul');
  ul.style.listStyle = 'none';
  ul.style.paddingLeft = '0';

  locations.forEach(loc => {
    const label = `${loc.name}${loc.state ? ', ' + loc.state : ''}, ${loc.country} (lat: ${loc.lat.toFixed(3)}, lon: ${loc.lon.toFixed(3)})`;
    const li = document.createElement('li');

    li.textContent = label;
    li.style.margin = '8px 0';
    li.style.cursor = 'pointer';
    li.style.padding = '8px';
    li.style.border = '1px solid #ddd';
    li.style.borderRadius = '6px';
    li.title = 'Nhấn để xem thời tiết tại đây';

    li.addEventListener('click', () => {
      // Lưu lastCoords để dùng khi đổi đơn vị
      lastCoords = { lat: loc.lat, lon: loc.lon, label };
      fetchWeatherAndForecast(loc.lat, loc.lon, label);
    });

    ul.appendChild(li);
  });

  resultDiv.appendChild(ul);
}

/* -------------------------
   fetchWeatherAndForecast(lat, lon, label)
   - Gọi song song 2 API:
     + Current weather: /data/2.5/weather?lat=...&lon=...&units=...
     + Forecast 5-day: /data/2.5/forecast?lat=...&lon=...&units=...
   - units lấy từ biến global 'units' (metric / imperial)
   - Sau khi có cả 2 kết quả, build HTML và hiển thị
------------------------- */
function fetchWeatherAndForecast(lat, lon, label = '') {
  resultDiv.innerHTML = `<p>Đang tải dữ liệu thời tiết cho ${label}…</p>`;

  const currentUrl = `${WEATHER_API_URL}?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${units}&lang=vi`;
  const forecastUrl = `${FORECAST_API_URL}?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${units}&lang=vi`;

  const currentPromise = fetch(currentUrl).then(r => {
    if (!r.ok) throw new Error(`Lỗi API thời tiết hiện tại: ${r.status} ${r.statusText}`);
    return r.json();
  });

  const forecastPromise = fetch(forecastUrl).then(r => {
    if (!r.ok) throw new Error(`Lỗi API dự báo: ${r.status} ${r.statusText}`);
    return r.json();
  });

  Promise.all([currentPromise, forecastPromise])
    .then(([currentData, forecastData]) => {
      // Khi có kết quả, lần lượt build phần current và forecast
      const currentHtml = buildCurrentWeatherHtml(currentData);
      const forecastHtml = buildDailyMinMaxForecastHtml(forecastData);
      resultDiv.innerHTML = currentHtml + forecastHtml;
    })
    .catch(err => {
      console.error('fetchWeatherAndForecast error:', err);
      resultDiv.innerHTML = `<p class="error">${err.message}</p>`;
    });
}

/* -------------------------
   buildCurrentWeatherHtml(data)
   - Tạo HTML cho phần weather hiện tại
   - Kiểm tra defensive (nếu field thiếu vẫn không crash)
------------------------- */
function buildCurrentWeatherHtml(data) {
  const icon = (data.weather && data.weather[0]) ? data.weather[0].icon : '';
  const description = (data.weather && data.weather[0]) ? data.weather[0].description : '';
  const cityName = data.name || '';
  const temp = data.main ? Math.round(data.main.temp) : '-';
  const feelsLike = data.main ? Math.round(data.main.feels_like) : '-';
  const humidity = data.main ? data.main.humidity : '-';
  const windSpeed = data.wind ? data.wind.speed : '-';

  // Đơn vị gió: metric -> m/s, imperial -> mph
  const windUnit = units === 'metric' ? 'm/s' : 'mph';

  return `
    <div class="weather-info" style="margin-bottom:14px;">
      ${icon ? `<img src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="${description}">` : ''}
      <div class="text">
        <h2 style="margin-bottom:6px">${cityName}</h2>
        <p><strong>Nhiệt độ:</strong> ${temp} ${unitSymbol} &nbsp; <strong>(Cảm giác:</strong> ${feelsLike} ${unitSymbol})</p>
        <p><strong>Thời tiết:</strong> ${description}</p>
        <p class="small"><strong>Độ ẩm:</strong> ${humidity}% &nbsp; <strong>Gió:</strong> ${windSpeed} ${windUnit}</p>
      </div>
    </div>
  `;
}

// ---------------------------
// buildDailyMinMaxForecastHtml(forecastData)
// - Tính min/max mỗi ngày từ dữ liệu 3-hourly
// - Chọn item "đại diện" cho mỗi ngày là entry có giờ gần với GIỜ HIỆN TẠI theo múi giờ của location
// ---------------------------
function buildDailyMinMaxForecastHtml(forecastData) {
  if (!forecastData || !Array.isArray(forecastData.list)) {
    return `<p class="error">Không có dữ liệu dự báo.</p>`;
  }

  // Lấy timezone offset của location (đơn vị: giây). Có thể âm hoặc dương.
  const tzOffset = (forecastData.city && typeof forecastData.city.timezone === 'number') ? forecastData.city.timezone : 0;

  // Tính giờ hiện tại theo múi giờ của location:
  // - Date.now() trả về ms hiện tại UTC ở client
  // - Cộng tzOffset (giây -> ms) để có timestamp "local" tại location
  // - Dùng getUTCHours() trên timestamp đã điều chỉnh để lấy hour local
  const nowLocalHour = new Date(Date.now() + tzOffset * 1000).getUTCHours();

  // Nhóm các item theo ngày địa phương (YYYY-MM-DD)
  const groups = {};
  for (const item of forecastData.list) {
    const localTs = (item.dt + tzOffset) * 1000; // ms
    const localDate = new Date(localTs);
    const dateKey = localDate.toISOString().split('T')[0]; // YYYY-MM-DD
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push({ item, localDate });
  }

  // Chuyển groups thành mảng ngày, sort tăng dần
  const days = Object.keys(groups).sort().map(dateKey => {
    const arr = groups[dateKey];

    // Tính min và max cho ngày này (dùng item.main.temp_min / temp_max)
    let minTemp = Infinity;
    let maxTemp = -Infinity;
    arr.forEach(({ item }) => {
      if (item.main && typeof item.main.temp_min === 'number') minTemp = Math.min(minTemp, item.main.temp_min);
      if (item.main && typeof item.main.temp_max === 'number') maxTemp = Math.max(maxTemp, item.main.temp_max);
    });
    if (minTemp === Infinity) minTemp = null;
    if (maxTemp === -Infinity) maxTemp = null;

    // Chọn item đại diện: entry có giờ gần "nowLocalHour" nhất
    // Xử lý wrap-around: diff = min(|h - target|, 24 - |h - target|)
    let rep = arr[0];
    const targetHour = nowLocalHour;
    let bestDiff = Math.abs(rep.localDate.getUTCHours() - targetHour);
    if (bestDiff > 12) bestDiff = 24 - bestDiff; // wrap-around
    for (const entry of arr) {
      const h = entry.localDate.getUTCHours();
      let diff = Math.abs(h - targetHour);
      if (diff > 12) diff = 24 - diff; // handle wrap-around (ex: target 23 vs h 1 => diff 2)
      if (diff < bestDiff) {
        rep = entry;
        bestDiff = diff;
      }
    }

    const repItem = rep.item;
    const icon = (repItem.weather && repItem.weather[0]) ? repItem.weather[0].icon : '';
    const desc = (repItem.weather && repItem.weather[0]) ? repItem.weather[0].description : '';

    return {
      dateKey,
      displayDate: new Date((repItem.dt + tzOffset) * 1000).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
      minTemp: minTemp !== null ? Math.round(minTemp) : '-',
      maxTemp: maxTemp !== null ? Math.round(maxTemp) : '-',
      icon,
      desc
    };
  });

  // Lấy tối đa 5 ngày (bắt đầu từ ngày đầu tiên trong dữ liệu)
  const daysToShow = days.slice(0, 5);

  // Build HTML cho các thẻ dự báo
  let html = `<h3>Dự báo (min / max) 5 ngày — đại diện theo giờ hiện tại</h3><div class="forecast-grid">`;
  daysToShow.forEach(d => {
    html += `
      <div class="forecast-day">
        <div style="font-size:0.9rem;margin-bottom:6px">${d.displayDate}</div>
        ${d.icon ? `<img src="https://openweathermap.org/img/wn/${d.icon}@2x.png" alt="${d.desc}" style="width:60px;height:60px;">` : ''}
        <div style="font-weight:700;margin-top:6px">${d.minTemp}${unitSymbol} / ${d.maxTemp}${unitSymbol}</div>
        <div style="font-size:0.85rem;color:#555;margin-top:4px">${d.desc}</div>
      </div>
    `;
  });
  html += `</div>`;
  return html;
}

/* -------------------------
   Ghi chú cuối:
   - Để chạy trên local, khuyến nghị serve bằng HTTP server (python -m http.server) thay vì mở file trực tiếp.
   - Nếu muốn bỏ ngày hôm nay và chỉ hiển thị từ ngày mai, mình có thể sửa logic lọc days.slice(...) để loại ngày hiện tại.
   - Khi deploy công khai, cân nhắc dùng backend proxy để ẩn API key (hiện đang lộ ở client).
------------------------- */