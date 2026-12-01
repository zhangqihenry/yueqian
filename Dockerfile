# ---------- 第一阶段：构建前端（产物与处理器架构无关，固定在构建机的架构上运行） ----------
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --registry=${NPM_REGISTRY}
COPY web/ ./
RUN npm run build

# ---------- 第二阶段：运行环境 ----------
FROM node:24-bookworm-slim
ARG NPM_REGISTRY=https://registry.npmjs.org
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
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --registry=${NPM_REGISTRY} && npm cache clean --force
COPY server ./server
COPY --from=web /app/web/dist ./web/dist

USER node
VOLUME /data
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/meta').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["tini", "--"]
CMD ["node", "server/index.js"]
