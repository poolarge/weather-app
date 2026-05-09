# 天气预报网站

基于 **Open-Meteo** 免费天气 API 的全球天气预报网站。纯 JavaScript 前后端，无需任何 API Key。

### 功能

- 全球城市天气搜索（中英文城市名 + 实时下拉建议）
- 当前天气详情：温度、体感温度、湿度、风速、风向
- 未来 7 天预报卡片
- 首页 8 个国际大城市默认天气卡片（北京、上海、东京、纽约、伦敦、巴黎、悉尼、迪拜）
- 深色主题 UI，手机端适配

---

## 架构

```
浏览器 ──HTTPS──> Cloudflare (橙色云朵) ──HTTPS──> Nginx (443)
                                                      │
                                             127.0.0.1:3000 (HTTP)
                                                      │
                                               Node.js Express
                                                      │
                                          ┌───────────┼───────────┐
                                          │           │           │
                                    静态文件       /api/weather  /api/geocode
                                    (index.html)      │           │
                                                      ▼           ▼
                                                Open-Meteo API (免费)
```

- 前端：原生 HTML/CSS/JS，无框架依赖
- 后端：Node.js + Express，监听 `127.0.0.1:3000`
- 反代：Nginx 处理 HTTPS 和域名路由
- CDN/防护：Cloudflare（可选）
- 天气数据：Open-Meteo（免费，无需 API Key）
- SSL：Let's Encrypt 自动续期

---

## 前置要求

| 依赖 | 版本 | 用途 |
|------|------|------|
| Node.js | ≥18.x | 运行天气服务 |
| npm | ≥9.x | 安装依赖 |
| Nginx | ≥1.24 | HTTPS 反代 |
| Certbot | ≥2.x | Let's Encrypt SSL 证书 |
| 域名 | — | A 记录指向服务器 IP |
| （可选）Cloudflare | — | DNS 管理 + CDN |

---

## 部署步骤

以下以 Ubuntu 24.04 为例。

### 第 1 步：克隆项目

```bash
git clone https://github.com/你的用户名/weather-app.git
cd weather-app
```

### 第 2 步：安装 Node.js 并启动服务

```bash
# 安装依赖
npm install

# 直接启动（前台测试）
node server.js

# 看到输出：天气预报服务已启动: http://127.0.0.1:3000
```

验证本地运行：
```bash
curl http://127.0.0.1:3000/
# 应返回 HTTP 200 和 HTML 页面
```

### 第 3 步：配置 systemd 守护进程（推荐）

让服务在后台持久运行，开机自启。

```bash
sudo tee /etc/systemd/system/weather-app.service > /dev/null << 'EOF'
[Unit]
Description=天气预报网站
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/weather-app
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable weather-app
sudo systemctl start weather-app
```

检查状态：
```bash
sudo systemctl status weather-app
ss -tlnp | grep 3000
# 应显示 LISTEN 127.0.0.1:3000
```

> **安全说明**：服务绑定在 `127.0.0.1`，外网无法直接访问 3000 端口，必须通过 Nginx 反代。

### 第 4 步：安装 Nginx + Certbot

```bash
sudo apt-get update
sudo apt-get install -y nginx certbot python3-certbot-nginx
```

启动 Nginx：
```bash
sudo systemctl enable nginx
sudo systemctl start nginx
```

### 第 5 步：配置 Nginx 反代

项目中已包含 Nginx 配置模板 `nginx-template.conf`：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name __DOMAIN__;    # 替换为你的域名

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

手动配置：
```bash
# 替换你的域名
DOMAIN="weather.yourdomain.com"

sudo sed "s/__DOMAIN__/$DOMAIN/g" nginx-template.conf \
  | sudo tee /etc/nginx/sites-available/$DOMAIN

sudo ln -s /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/
sudo nginx -t          # 检查语法
sudo systemctl reload nginx
```

### 第 6 步：DNS 设置

在域名服务商添加一条 **A 记录**：

```
类型:    A
名称:    weather    （或 @，取决你想要的子域名）
值:      <你的服务器公网 IP>
TTL:     600
```

验证 DNS 生效：
```bash
host weather.yourdomain.com
# 应返回你的服务器 IP
```

### 第 7 步：申请 SSL 证书

域名解析生效后执行：

```bash
DOMAIN="weather.yourdomain.com"

sudo certbot --nginx -d "$DOMAIN" \
  --non-interactive \
  --agree-tos \
  --email "admin@yourdomain.com" \
  --redirect
```

成功后会输出：
```
Successfully deployed certificate for weather.yourdomain.com
Congratulations! You have successfully enabled HTTPS
```

Certbot 会自动配置续期定时任务（每天检查两次）。

验证：
```bash
curl -I https://weather.yourdomain.com/
# 应返回 HTTP/2 200
# HTTP 访问会自动 301 跳转到 HTTPS
```

> **一键脚本**：项目中的 `bind-domain.sh` 封装了上面第 5-7 步，一条命令完成：
> ```bash
> sudo bash bind-domain.sh weather.yourdomain.com
> ```

### 第 8 步（可选）：启用 Cloudflare 代理

如果使用 Cloudflare 管理 DNS，可以开启橙色云朵（代理）获得 CDN 加速和 DDoS 防护。

**前提**：服务器 SSL 已配好（第 7 步完成）。

Cloudflare 操作：
1. DNS 记录 → 把 `weather` 的代理切换为 **橙色云朵**（已代理）
2. SSL/TLS → 加密模式选 **完全（严格）**

```
用户 → Cloudflare (HTTPS, 边缘证书) → 你的服务器 (HTTPS, Let's Encrypt)
```

**不要选"灵活"模式**，那个模式下 Cloudflare 到源站走 HTTP，不安全。

---

## 项目文件说明

```
weather-app/
├── server.js              # Express 后端入口
├── package.json           # 项目配置和依赖
├── package-lock.json      # 依赖锁定版本
├── public/
│   └── index.html         # 前端页面（HTML + CSS + JS）
├── nginx-template.conf    # Nginx 反代配置模板
├── bind-domain.sh         # 一键域名绑定脚本
├── .gitignore
└── README.md
```

### 后端 API

两个代理接口，转发到 Open-Meteo：

| 接口 | 参数 | 说明 |
|------|------|------|
| `GET /api/weather` | `lat`, `lon` | 获取指定经纬度的当前天气 + 7 天预报 |
| `GET /api/geocode` | `city` | 城市名 → 经纬度（支持中英文） |

### 前端数据结构

默认城市列表在 `index.html` 的 `DEFAULT_CITIES` 数组中定义：

```js
const DEFAULT_CITIES = [
  { name: '北京', lat: 39.91, lon: 116.40 },
  { name: '上海', lat: 31.23, lon: 121.47 },
  // ... 修改或增减城市
];
```

---

## 更新 / 维护

```bash
# 拉取最新代码
cd /home/ubuntu/weather-app
git pull

# 安装新依赖（如有）
npm install

# 重启服务
sudo systemctl restart weather-app
```

SSL 证书过期检查：Certbot 已配置自动续期定时任务，无需手动操作。可手动检查：

```bash
sudo certbot certificates
sudo certbot renew --dry-run   # 模拟续期测试
```

---

## 许可证

MIT
