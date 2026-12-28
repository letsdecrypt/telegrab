# 部署说明

monorepo 的构建与托管方式。**推荐路径是 deb 包**（见第 1 节）；下方第 2 节起的手动布局仍然有效。

## 1. deb 包（推荐）

CI 在推送 `v*` tag 时自动构建 `telegrab_<version>_amd64.deb` 并上传到对应 Release（构建发生在 ubuntu:20.04 容器内，glibc 下限低、可直接安装到当前 Ubuntu）。

```bash
# 安装（会自动创建 telegrab 系统用户、/var/lib/telegrab 数据目录，
# 安装 systemd units 并 enable socket）
sudo dpkg -i telegrab_0.3.0-1_amd64.deb

# 首次配置：编辑 /etc/telegrab/configuration/production.yaml
#   - base_url：读者访问到的公网地址
#   - database：连接信息（库需已建好）
#   - admin_token：mutation 鉴权令牌（留空则关闭）
sudo vim /etc/telegrab/configuration/production.yaml

sudo systemctl restart telegrab.service
```

Caddy 静态托管前端（hash 路由，只需服务 `/`）并反代 API：

```caddyfile
telegrab.example.com {
	root * /usr/share/telegrab/web
	try_files {path} /index.html
	file_server
	reverse_proxy /api/* 127.0.0.1:9000
	reverse_proxy /graphql* 127.0.0.1:9000
	reverse_proxy /resource/* 127.0.0.1:9000
	reverse_proxy /opds/* 127.0.0.1:9000
}
```

安装时会启用 `telegrab-backup.timer`（每日数据库备份）；复制 `contrib/backup.env.example` 为 `/etc/telegrab/backup.env` 并填写 `DATABASE_URL`（权限 600），详见 `docs/configuration.md`。

升级：`dpkg -i` 新 deb 即可；`/etc/telegrab` 配置为 conffile（改动会被保留并提示冲突），`/var/lib/telegrab` 数据不动。

## 2. 手动布局（无 deb 时）

| 内容 | 位置 | 说明 |
|---|---|---|
| 后端二进制 | `/usr/bin/telegrab` | release 产物 |
| 前端静态文件 | `/usr/share/telegrab/web`（`web/dist`） | hash 路由，SPA fallback 只需 `/index.html` |
| 配置 | `/etc/telegrab/configuration/` | `TELEGRAB_CONFIG_DIR=/etc/telegrab/configuration` |
| 图片/cbz 数据 | `/var/lib/telegrab/data/{pic,cbz}` | 升级时保持不动 |

systemd units 见 `telegrab.service` / `telegrab.socket`（随 deb 安装到 `/etc/systemd/system/`）。

## 3. 构建（本地/CI 通用）

```bash
cd server && cargo build --release --bin telegrab
cd web && pnpm install --frozen-lockfile && pnpm relay && pnpm build
```

数据库迁移随启动自动执行（`database.auto_migrate: true`）；若关闭，改为手动 `sqlx migrate run`（在 `server/` 下、使用生产 DATABASE_URL）。

> AI生成
