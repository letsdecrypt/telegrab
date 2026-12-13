#!/usr/bin/env bash
set -x
set -eo pipefail

# sqlx CLI 读取 server/.env 并在 Rust 工作区内执行迁移
cd "$(dirname "$0")/../server"

sudo -u postgres psql -c "CREATE USER telegrab WITH PASSWORD 'password';"
sudo -u postgres psql -c "CREATE DATABASE telegrab OWNER telegrab;"

sqlx database create
sqlx migrate run