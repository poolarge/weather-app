#!/bin/bash
set -e

DOMAIN="$1"
if [ -z "$DOMAIN" ]; then
    echo "用法: sudo bash bind-domain.sh <你的域名>"
    echo "示例: sudo bash bind-domain.sh weather.mysite.com"
    exit 1
fi

echo "=== 1/3 生成 Nginx 配置 ==="
sed "s/__DOMAIN__/$DOMAIN/g" /home/ubuntu/weather-app/nginx-template.conf | sudo tee /etc/nginx/sites-available/$DOMAIN > /dev/null
sudo ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/$DOMAIN

echo "=== 2/3 测试 Nginx 配置 ==="
sudo nginx -t

echo "=== 3/3 申请 SSL 证书 ==="
sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --email admin@$DOMAIN --redirect 2>&1 || {
    echo "SSL 证书申请失败，启用纯 HTTP 模式..."
    sudo systemctl reload nginx
    echo "HTTP 模式已就绪: http://$DOMAIN"
    exit 0
}

echo ""
echo "========================================"
echo "  ✅ 域名绑定完成！"
echo "  https://$DOMAIN"
echo "========================================"
