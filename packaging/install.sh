#!/bin/sh
# 阅签安装脚本：准备镜像、生成配置、启动服务。首次安装和升级都用它。
# 用法：在安装包解压出来的目录里执行 sh install.sh
# 重复执行是安全的，已有的 .env 和数据都不会被改动。
#
# 镜像的来源按安装包的内容决定：
#   完整包带有镜像文件，直接导入。
#   精简包只带应用部分。服务器上已有对应编号的运行环境时，在它上面生成这一版的镜像，不需要联网；
#   没有时从 Docker Hub 下载这一版的镜像。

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

image=$(sed -n 's/^ *image: *//p' docker-compose.yml | head -n 1)
image_file=$(ls yueqian-*-image.tar.gz 2>/dev/null | head -n 1 || true)
app_file=$(ls yueqian-*-app.tar.gz 2>/dev/null | head -n 1 || true)

if [ -n "$image_file" ]; then
  echo "== 导入镜像 $image_file，需要一两分钟"
  $DOCKER load -i "$image_file"
elif [ -n "$app_file" ]; then
  runtime=$(sed -n 's/^FROM *//p' app.Dockerfile | head -n 1)
  if $DOCKER image inspect "$runtime" >/dev/null 2>&1; then
    echo "== 服务器上已有运行环境 $runtime，在它上面生成 $image"
    $DOCKER build -t "$image" -f app.Dockerfile .
  else
    echo "== 服务器上没有运行环境 $runtime，从 Docker Hub 下载 $image"
    if ! $DOCKER pull "$image"; then
      echo "下载失败。这台服务器不能访问 Docker Hub 时，请改用同一版本的完整包，它带有运行环境。" >&2
      exit 1
    fi
  fi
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
  container=$($DOCKER compose ps -q yueqian 2>/dev/null | head -n 1)
  status=$($DOCKER inspect -f '{{.State.Health.Status}}' "${container:-yueqian}" 2>/dev/null || echo unknown)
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
echo "安装完成，当前版本的镜像是 $image。"
echo "  员工端：  http://服务器地址:$port"
echo "  管理后台：http://服务器地址:$port/admin"
echo "  首次安装的管理员初始密码：Yueqian@2026（在 .env 里改过的以 .env 为准），登录后请立即修改"
