#!/bin/sh
# 生成离线安装包 dist/yueqian-<版本号>.zip。
#
# 用法：sh packaging/build-package.sh [镜像名]
#   镜像名默认是 zhangqilq/yueqian:<版本号>，需要已经在本机，用 docker images 能看到。
#   docker 需要加 sudo 时：DOCKER="sudo docker" sh packaging/build-package.sh
#
# 依赖：docker、gzip，以及 python3 或 zip。优先用 python3 打包，它会把文件名标记为 UTF-8，
# 中文文件名在 Windows 和 Linux 下解压都不会乱码，不受系统语言环境影响。

set -eu
cd "$(dirname "$0")/.."

DOCKER="${DOCKER:-docker}"
REPO="zhangqilq/yueqian"

version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' package.json | head -n 1)
[ -n "$version" ] || { echo "没有从 package.json 读到版本号" >&2; exit 1; }
image="${1:-$REPO:$version}"
name="yueqian-$version"
out="dist/$name"

rm -rf "$out" "dist/$name.zip"
mkdir -p "$out"

# 安装包里的镜像统一命名为「仓库名:版本号」，和安装包里的 docker-compose.yml 对应
[ "$image" = "$REPO:$version" ] || $DOCKER tag "$image" "$REPO:$version"

echo "== 导出镜像 $REPO:$version"
$DOCKER save "$REPO:$version" | gzip > "$out/$name-image.tar.gz"

echo "== 整理文件"
sed "s|$REPO:latest|$REPO:$version|" packaging/docker-compose.yml > "$out/docker-compose.yml"
cp packaging/env.example "$out/.env.example"
cp packaging/install.sh "$out/install.sh"
cp -r samples "$out/samples"
sed "s|$REPO:latest|$REPO:$version|g; s|yueqian-1\.0\.0|$name|g" docs/deployment.md > "$out/部署说明.md"

# 部署说明另外生成一份网页版，方便在没有 Markdown 阅读器的电脑上查看。转换用镜像里自带的 Node.js
$DOCKER run --rm --entrypoint node \
  -v "$PWD/packaging/md2html.mjs:/md2html.mjs:ro" -v "$PWD/$out:/in:ro" \
  "$REPO:$version" /md2html.mjs /in/部署说明.md > "$out/部署说明.html"

echo "== 压缩"
if command -v python3 >/dev/null 2>&1; then
  (cd dist && python3 -m zipfile -c "$name.zip" "$name")
else
  (cd dist && zip -qr -UN=UTF8 "$name.zip" "$name")
fi
rm -rf "$out"

echo "已生成 dist/$name.zip（$(du -h "dist/$name.zip" | cut -f1)）"
