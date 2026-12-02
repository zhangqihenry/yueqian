# 镜像分成两部分：运行环境（Node.js、LibreOffice、中文字体）和应用（阅签自己的代码和依赖）。
# 运行环境很少变化，单独编号，编号写在 docker/RUNTIME_VERSION 里。
#
# RUNTIME_IMAGE 决定应用叠加在什么之上。默认值是下面的 runtime 阶段，从源码构建时现场生成运行环境。
# 发布流水线把它指向已经发布的运行环境镜像，例如 zhangqilq/yueqian:runtime-1，
# 这样各个版本共用同一份运行环境，离线升级时只需要传送应用部分。
ARG RUNTIME_IMAGE=runtime

# ---------- 构建前端（产物与处理器架构无关，固定在构建机的架构上运行） ----------
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --registry=${NPM_REGISTRY}
COPY web/ ./
RUN npm run build

# ---------- 安装后端依赖 ----------
FROM node:24-bookworm-slim AS deps
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --registry=${NPM_REGISTRY}

# ---------- 运行环境 ----------
# 改动这一阶段或 docker/fontconfig.conf 之后，要把 docker/RUNTIME_VERSION 里的编号加一，
# 发布流水线会检查这一点。编号变了，已经部署的服务器下一次升级需要使用完整包。
FROM node:24-bookworm-slim AS runtime
ARG APT_MIRROR=
# 设为 false 时不安装 LibreOffice 和中文字体，镜像小约 560 MB，Office 文档只提供下载
ARG WITH_OFFICE_PREVIEW=true

ENV NODE_ENV=production \
    TZ=Asia/Shanghai \
    DATA_DIR=/data \
    PORT=8080

# LibreOffice 用于把 Office 文档转成 PDF 供在线预览，中文字体保证转换后的版面可读
RUN if [ -n "${APT_MIRROR}" ]; then sed -i "s|deb.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list.d/debian.sources; fi \
 && apt-get update \
 && apt-get install -y --no-install-recommends fontconfig tini \
 && if [ "${WITH_OFFICE_PREVIEW}" = "true" ]; then \
      apt-get install -y --no-install-recommends \
        libreoffice-writer libreoffice-calc libreoffice-impress \
        fonts-noto-cjk fonts-liberation; \
    fi \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data \
 && chown node:node /data

# 字体配置：登记后台上传字体的目录 /data/fonts，并规定缺少中文字体时用哪种思源字体代替
COPY docker/fontconfig.conf /etc/fonts/local.conf

WORKDIR /app
USER node
VOLUME /data
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/meta').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["tini", "--"]
CMD ["node", "server/index.js"]

# ---------- 应用 ----------
# 这一阶段只往 /app 里放文件，不执行命令。精简包里的应用部分就是这个目录的内容，
# 在服务器上叠加到运行环境之后，得到的镜像和这里构建出来的一致。
FROM ${RUNTIME_IMAGE}
COPY package.json package-lock.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY server ./server
COPY --from=web /app/web/dist ./web/dist
