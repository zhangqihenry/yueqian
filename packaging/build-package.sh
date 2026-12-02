#!/bin/sh
# 生成两种安装包，解压出来都是 yueqian-<版本号> 目录：
#   dist/yueqian-<版本号>.zip       完整包，带镜像文件，用于离线首次安装和运行环境换代
#   dist/yueqian-<版本号>-lite.zip  精简包，只带应用部分，用于离线升级和能联网的服务器
#
# 用法：sh packaging/build-package.sh [镜像名] [运行环境镜像名]
#   镜像名默认是 zhangqilq/yueqian:<版本号>，运行环境镜像名默认是 zhangqilq/yueqian:runtime-<编号>，
#   编号取自 docker/RUNTIME_VERSION。两个镜像都要已经在本机，并且前者是在后者之上构建的。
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
runtime_version=$(tr -d '[:space:]' < docker/RUNTIME_VERSION)
[ -n "$runtime_version" ] || { echo "没有从 docker/RUNTIME_VERSION 读到运行环境编号" >&2; exit 1; }

image="$REPO:$version"
runtime="$REPO:runtime-$runtime_version"
name="yueqian-$version"
full="dist/.full/$name"
lite="dist/.lite/$name"

# 安装包里的镜像统一命名为「仓库名:版本号」和「仓库名:runtime-编号」，和安装包里的配置对应
[ "${1:-$image}" = "$image" ] || $DOCKER tag "$1" "$image"
[ "${2:-$runtime}" = "$runtime" ] || $DOCKER tag "$2" "$runtime"

# 应用镜像必须叠加在这一份运行环境之上，否则精简包在服务器上生成的镜像会和发布的镜像不一致
layers() { $DOCKER image inspect -f '{{range .RootFS.Layers}}{{println .}}{{end}}' "$1"; }
base_layers=$(layers "$runtime")
base_count=$(echo "$base_layers" | wc -l)
if [ "$(layers "$image" | head -n "$base_count")" != "$base_layers" ]; then
  echo "$image 不是在 $runtime 之上构建的，无法生成安装包" >&2
  exit 1
fi

rm -rf dist/.full dist/.lite "dist/$name.zip" "dist/$name-lite.zip"
mkdir -p "$full" "$lite"

echo "== 整理文件"
sed "s|$REPO:latest|$image|" packaging/docker-compose.yml > "$full/docker-compose.yml"
cp packaging/env.example "$full/.env.example"
cp packaging/install.sh "$full/install.sh"
cp -r samples "$full/samples"
sed "s|$REPO:latest|$image|g; s|yueqian-[0-9][0-9.]*[0-9]|$name|g; s|runtime-[0-9][0-9]*|runtime-$runtime_version|g" \
  docs/deployment.md > "$full/部署说明.md"

# 部署说明另外生成一份网页版，方便在没有 Markdown 阅读器的电脑上查看。转换用镜像里自带的 Node.js
$DOCKER run --rm --entrypoint node \
  -v "$PWD/packaging/md2html.mjs:/md2html.mjs:ro" -v "$PWD/$full:/in:ro" \
  "$image" /md2html.mjs /in/部署说明.md > "$full/部署说明.html"

cp -r "$full/." "$lite/"

echo "== 导出镜像 $image 和 $runtime"
$DOCKER save "$image" "$runtime" | gzip > "$full/$name-image.tar.gz"

echo "== 导出应用部分"
$DOCKER run --rm --entrypoint tar "$image" -czf - -C /app . > "$lite/$name-app.tar.gz"
cat > "$lite/app.Dockerfile" <<EOF
# 在服务器已有的运行环境上叠加这一版的应用，由 install.sh 调用，构建过程不需要联网
FROM $runtime
ADD $name-app.tar.gz /app/
EOF

echo "== 压缩"
pack() {
  if command -v python3 >/dev/null 2>&1; then
    (cd "$1" && python3 -m zipfile -c "../$2" "$name")
  else
    (cd "$1" && zip -qr -UN=UTF8 "../$2" "$name")
  fi
}
pack dist/.full "$name.zip"
pack dist/.lite "$name-lite.zip"
rm -rf dist/.full dist/.lite

echo "已生成 dist/$name.zip（$(du -h "dist/$name.zip" | cut -f1)）和 dist/$name-lite.zip（$(du -h "dist/$name-lite.zip" | cut -f1)）"
