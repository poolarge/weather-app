const express = require('express');
const path = require('path');

const app = express();
const PORT = 3000;

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 天气代理 API — 转发到 Open-Meteo（免费，无需 API Key）
app.get('/api/weather', async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: '请提供 lat 和 lon 参数' });
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`;

    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('天气 API 请求失败:', err.message);
    res.status(502).json({ error: '天气数据获取失败' });
  }
});

// 地理编码代理 API — 城市名 → 经纬度
app.get('/api/geocode', async (req, res) => {
  const { city } = req.query;
  if (!city) {
    return res.status(400).json({ error: '请提供 city 参数' });
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=zh&format=json`;

    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('地理编码请求失败:', err.message);
    res.status(502).json({ error: '城市搜索失败' });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`天气预报服务已启动: http://127.0.0.1:${PORT}`);
});
