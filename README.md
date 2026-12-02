# 阅签 Yueqian

阅签是一个供单位内部使用的文件确认系统。管理员把需要全体员工阅读、学习或签收的文件发布到网站上，员工在浏览器中查看文件，填写姓名、工号和部门并签名确认，管理员随后导出带有签名的确认名单。以往这类文件靠邮件群发，各部门在纸质表格上签字后再汇总交回，阅签把查看、签字和汇总三个环节都放到了线上。

*Yueqian is a self-hosted web app for distributing documents to all staff and collecting read, study or sign-off confirmations with handwritten signatures. The interface is in Chinese.*

## 功能

管理员凭密码登录后台，以批次为单位发布文件。一个批次可以包含一个或多个文件，员工对整个批次只需确认一次。发布时需要选择确认方式，可选阅读、学习和签收，员工端的按钮与导出表格的标题会随之变化。批次可以随时暂停，暂停后员工端不再显示，文件和已有的确认记录仍保留在服务器上，恢复发布后继续累计。批次也可以删除，删除会同时清除文件和确认记录。

员工无需注册和登录，打开网站即可看到当前需要确认的文件。PDF、Office 文档、图片、文本和常见视频可以直接在页面中查看，所有文件都可以下载。确认时填写姓名、工号和部门，然后用鼠标或手指手写签名，也可以上传一张签名照片。上传的照片支持裁剪，便于从整张白纸中只取签名部分，系统还会去除纸张底色，只保留笔迹。同一工号对同一批次只能确认一次。

后台可以查看每个批次的确认名单，按姓名、工号或部门检索，并删除填写有误的记录，被删除记录对应的员工可以重新确认。名单可以导出为 Excel 表格，表格包含标题、序号、姓名、工号、部门、签名和确认时间，部门按后台部门名单的顺序排列，同一部门内按工号排列。所有人员的行高一致，签名按比例缩放后居中放在单元格内，表格已按 A4 纵向设置好打印版式。

## 部署

阅签以单个 Docker 容器运行，不依赖外部数据库，运行时不需要访问互联网。部署有三种方式，启动完成后，员工端的地址是 `http://服务器地址:8080`，管理后台的地址是 `http://服务器地址:8080/admin`。

### 使用 Docker Hub 上的镜像

服务器能够访问 Docker Hub 时，这是最简单的方式。镜像名是 `zhangqilq/yueqian`，同时提供 x86_64 和 ARM64 两种架构。新建一个目录，下载部署用的配置文件后启动：

```bash
mkdir yueqian && cd yueqian
curl -fsSL -o docker-compose.yml https://raw.githubusercontent.com/zhangqihenry/yueqian/main/packaging/docker-compose.yml
docker compose up -d
```

需要调整端口、站点名称等配置时，在同一目录下新建 `.env` 文件，写入下文的配置项，再执行一次 `docker compose up -d`。

### 使用安装包

[Releases](https://github.com/zhangqihenry/yueqian/releases) 页面为每个版本提供两种安装包，里面有配置文件、安装脚本和部署说明，解压后执行 `sh install.sh` 即可，详细步骤见 [docs/deployment.md](docs/deployment.md)。

- 完整包 `yueqian-版本号.zip` 约 340 MB，带有已经构建好的镜像，适合不能访问外网的服务器第一次安装。包中的镜像适用于 x86_64 架构。
- 精简包 `yueqian-版本号-lite.zip` 约 11 MB，只带阅签自己的程序，用于升级。镜像中的 Node.js、LibreOffice 和中文字体作为运行环境单独编号，服务器上已经有同一编号的运行环境时，安装脚本在它上面生成新版本的镜像，不需要联网。服务器能访问 Docker Hub 时，也可以用精简包做第一次安装。

### 从源码构建

服务器上需要有 Docker 和 Docker Compose。获取代码后，在项目目录下执行：

```bash
docker compose up -d --build
```

首次构建会自动下载 LibreOffice 和中文字体，下载量约 210 MB，需要几分钟到十几分钟，构建出的镜像约 840 MB。需要调整配置时，把 `.env.example` 复制为 `.env`，修改后重新执行上面的命令。构建时如果访问默认软件源较慢，可以在 `.env` 中通过 `NPM_REGISTRY` 和 `APT_MIRROR` 指定镜像源。

系统不设员工账号，员工的身份以本人填写的姓名和工号为准，建议只在单位内网中开放访问。

## 管理员密码

管理员的初始密码是 `Yueqian@2026`。首次登录后，后台会提示修改密码，修改入口在右上角的设置菜单中。初始密码是公开的，部署后请尽快修改。

忘记密码时，在服务器上执行下面的命令，把密码重置为初始密码：

```bash
docker compose exec yueqian node server/reset-password.js
```

也可以在命令后面直接给出新密码，长度为 8 至 64 位：

```bash
docker compose exec yueqian node server/reset-password.js 新密码
```

重置后，所有已登录的后台会话立即失效。

## 配置项

以下配置通过 `.env` 文件设置，均有默认值。

- `HOST_PORT`：对外访问的端口，默认为 `8080`。
- `SITE_NAME`：显示在页面和浏览器标签上的站点名称，默认为「阅签」。
- `ADMIN_INITIAL_PASSWORD`：管理员初始密码，只在首次启动和执行重置命令时生效。
- `MAX_UPLOAD_MB`：单个文件的大小上限，单位为 MB，默认为 `2048`。
- `TZ`：时区，影响导出表格中的确认时间，默认为 `Asia/Shanghai`。
- `COOKIE_SECURE`：通过 HTTPS 访问时设为 `true`。
- `TRUST_PROXY`：前面有一层反向代理时设为 `1`。
- `WITH_OFFICE_PREVIEW`：从源码构建时是否安装 LibreOffice，默认为 `true`，修改后需要重新构建。

通过 Nginx 等反向代理访问时，需要把代理的请求体大小上限调到不小于 `MAX_UPLOAD_MB`，否则大文件无法上传。配置示例见 [docs/deployment.md](docs/deployment.md)。

## 使用说明

### 发布文件

在后台点击「新建批次」，填写标题，选择确认方式，添加一个或多个文件后提交。文件逐个上传，全部完成后批次自动发布。如果希望先上传、稍后再发布，可以关闭「上传后立即发布」，之后在批次卡片上点击恢复发布。已发布的批次可以编辑标题、说明和确认方式，也可以增减文件。

### 部门名单

后台的设置菜单中可以维护部门名单。设置名单后，员工确认时从名单中选择部门，导出的表格里部门名称保持一致，并按名单的顺序排列。名单留空时，部门由员工自行填写。

### 员工确认

员工打开网站，进入需要确认的文件，查看后点击页面底部的确认按钮，填写信息并签名后提交。浏览器会记住上次填写的姓名、工号和部门，下次确认时自动带出。已确认的文件在本机上会归入「已确认」一栏。

### 导出名单

在批次卡片上点击导出按钮，或者在确认名单中点击「导出表格」，即可下载该批次的 Excel 表格。阅读、学习、签收三种确认方式对应的表格标题分别是「《标题》确认阅读名单」「《标题》确认学习名单」「《标题》确认签收名单」。

## 文件格式与在线预览

系统支持上传下列格式，未列出的格式会被拒绝。

- 文档：PDF、Word、Excel、PowerPoint、WPS、RTF、OpenDocument、TXT、Markdown、CSV。
- 视频：MP4、MOV、M4V、WebM、AVI、MKV、WMV、FLV、MPEG、3GP。
- 图片与音频：JPG、PNG、GIF、WebP、BMP、MP3、WAV、M4A、AAC、OGG。
- 压缩包：ZIP、RAR、7Z。

PDF、图片和文本直接在页面中显示。Office 文档在上传后由服务器上的 LibreOffice 转换为 PDF 用于预览，转换需要几秒到几十秒，期间页面显示为生成中，员工下载到的始终是原始文件。视频的在线播放取决于浏览器，MP4 和 WebM 的兼容性最好，其余格式在无法播放时会提示下载。压缩包只提供下载。

Office 文档的预览效果与服务器上的字体有关。镜像内置了思源黑体和思源宋体，文档用到其他字体时会以它们代替：宋体、仿宋、楷体、小标宋一类换成思源宋体，黑体、微软雅黑一类换成思源黑体。替代后文字不会缺失，版面可能与原稿略有出入。公文常用的仿宋、楷体、小标宋等字体可以由管理员在后台补充：打开设置菜单中的「预览字体」，上传 TTF、OTF 或 TTC 格式的字体文件即可，不需要重启服务。新字体对之后上传的文档立即生效，已有文档的预览可以在同一页面点击「重新生成预览」刷新。上传的字体保存在数据卷中，升级和重建容器后仍然保留。上传字体前请确认拥有相应的使用授权。

从源码构建时，可以选择不在镜像中安装 LibreOffice。在 `.env` 中设置 `WITH_OFFICE_PREVIEW=false` 后重新构建，镜像会缩小到约 280 MB。这样做以后，Word、Excel 和 PowerPoint 文件不再在页面中显示，员工需要下载后用本机的办公软件打开。PDF、图片、文本和视频的在线查看不受影响。

## 数据与备份

数据库、上传的文件、生成的预览和后台上传的字体都保存在名为 `yueqian_yueqian-data` 的 Docker 数据卷中，升级和重建容器不会影响数据。备份时执行下面的命令，把数据卷打包到当前目录：

```bash
docker run --rm --user root --entrypoint tar \
  -v yueqian_yueqian-data:/data -v "$PWD":/backup \
  zhangqilq/yueqian:latest czf /backup/yueqian-backup.tar.gz -C /data .
```

恢复数据的方法见 [docs/deployment.md](docs/deployment.md)。

## 本地开发

本地开发需要 Node.js 22.13 或更高版本。后端使用 Express 和 Node.js 内置的 SQLite，前端使用 React、Vite 和 Motion。

```bash
npm install
npm --prefix web install
npm run dev:server   # 后端，端口 8080
npm run dev:web      # 前端，端口 5173，接口请求转发到后端
```

本地运行时，数据保存在项目目录下的 `data` 文件夹。Office 文档的预览依赖 LibreOffice，本机未安装时这类文件只能下载，其余功能不受影响。

`samples` 文件夹中附有 Word、Excel、PowerPoint 和 PDF 样本各一份，可以用来测试上传和在线预览。完整包和精简包由 `packaging/build-package.sh` 生成。

`Dockerfile` 把镜像分成运行环境和应用两个阶段。改动运行环境阶段或 `docker/fontconfig.conf` 之后，需要把 `docker/RUNTIME_VERSION` 里的编号加一。

## 许可

Copyright (C) 2026 Henry Zhang

本项目以 [GNU Affero 通用公共许可证第 3 版](LICENSE)（AGPL-3.0）开源。任何人都可以免费使用、修改和分发本软件，包括用于商业用途。分发修改后的版本，或者把修改后的版本架设成网络服务供他人使用时，必须以同样的许可证公开完整的源代码。本软件按现状提供，不附带任何担保。
