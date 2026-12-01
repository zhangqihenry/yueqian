#!/bin/sh
# 阅签安装脚本：导入镜像、生成配置、启动服务。
# 用法：在安装包解压出来的目录里执行 sh install.sh
# 重复执行是安全的，已有的 .env 和数据都不会被改动。

set -eu
cd "$(dirname "$0")"

DOCKER="${DOCKER:-docker}"

if ! $DOCKER version >/dev/null 2>&1; then
  echo "无法执行 docker。请确认已经安装 Docker，并且当前账户有权限使用（可以改用 root 或在前面加 sudo）。" >&2
  exit 1
fi
if ! $DOCKER compose version >/dev/null 2>&1; then
  echo "没有找到 Docker Compose 插件，请先安装（docker compose version 能正常输出版本号）。" >&2
  exit 1
fi

image_file=$(ls yueqian-*-image.tar.gz 2>/dev/null | head -n 1 || true)
if [ -n "$image_file" ]; then
  echo "== 导入镜像 $image_file，需要一两分钟"
  $DOCKER load -i "$image_file"
else
  echo "== 目录里没有镜像文件，启动时将从 Docker Hub 下载"
fi

if [ ! -f .env ]; then
  cp .env.example .env
  echo "== 已生成配置文件 .env，使用默认配置"
fi

echo "== 启动服务"
$DOCKER compose up -d

port=$(grep -E '^HOST_PORT=' .env | tail -n 1 | cut -d= -f2-)
port=${port:-8080}

echo "== 等待服务就绪"
i=0
while :; do
  status=$($DOCKER inspect -f '{{.State.Health.Status}}' yueqian 2>/dev/null || echo unknown)
  [ "$status" = "healthy" ] && break
  i=$((i + 1))
  if [ "$i" -ge 60 ]; then
    echo "服务在 2 分钟内没有就绪，最近的日志如下：" >&2
    $DOCKER compose logs --tail 40 yueqian >&2
    exit 1
  fi
  sleep 2
done

echo
echo "安装完成。"
echo "  员工端：  http://服务器地址:$port"
echo "  管理后台：http://服务器地址:$port/admin"
echo "  管理员初始密码：Yueqian@2026（在 .env 里改过的以 .env 为准），登录后请立即修改"
