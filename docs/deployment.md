# 阅签部署说明

本文面向负责部署的系统管理员，说明如何用安装包把阅签部署到一台服务器上，以及部署之后的升级和日常维护。

## 1. 系统概况

阅签是一个文件确认系统：管理员在网页后台发布文件，员工在浏览器里查看并签名确认，管理员导出带签名的名单。

- 整个系统只有一个 Docker 容器，不需要另外安装数据库。
- 容器内部监听 8080 端口，对外端口可以自行指定。
- 所有数据保存在一个 Docker 数据卷里，升级和重建容器不会丢失数据。
- 运行时不需要访问互联网。用完整包部署时，安装过程也不需要访问互联网。
- 员工端不需要登录，管理后台用密码登录，建议只在内网开放。

## 2. 服务器要求

| 项目 | 要求 |
|---|---|
| 处理器架构 | x86_64，也就是常见的 Intel 或 AMD 服务器 |
| 操作系统 | 能运行 Docker 的 Linux，例如 Ubuntu 22.04、Debian 12、CentOS Stream 9、Rocky Linux 9 |
| Docker | Docker Engine 20.10 或更高版本，带 Docker Compose 插件，能执行 `docker compose version` |
| 处理器和内存 | 不低于 2 核、2 GB 内存。转换 Office 文档时会短时间占用较多内存 |
| 磁盘 | 镜像约占 900 MB，另外按上传文件的总量预留空间，视频较多时建议预留 50 GB 以上 |
| 网络 | 员工的电脑和手机能访问服务器的对外端口 |

下面的命令需要以 root 身份执行，或者由属于 docker 用户组的账户执行。提示权限不足时，在命令前面加 `sudo`。

## 3. 两种安装包

阅签的镜像由两部分组成。运行环境包括 Node.js、LibreOffice 和中文字体，体积大，很少变化，有自己的编号，本版本使用的是 `runtime-1`。应用是阅签自己的程序，只有十几 MB，每个版本都不同。每个版本据此提供两种安装包，解压出来都是 `yueqian-1.1.0` 目录：

| 安装包 | 大小 | 内容 | 什么时候用 |
|---|---|---|---|
| 完整包 `yueqian-1.1.0.zip` | 约 340 MB | 运行环境和应用 | 不能联网的服务器第一次安装，或者运行环境的编号变了 |
| 精简包 `yueqian-1.1.0-lite.zip` | 约 11 MB | 只有应用 | 已经装过同一编号运行环境的服务器升级，或者服务器能访问 Docker Hub |

拿不准用哪一种时先用精简包，安装脚本会检查服务器上的情况，需要完整包时会给出提示。

两种安装包里的文件如下：

| 文件 | 用途 |
|---|---|
| `yueqian-版本号-image.tar.gz` | 只在完整包里。已经构建好的镜像，内含 LibreOffice 和中文字体 |
| `yueqian-版本号-app.tar.gz`、`app.Dockerfile` | 只在精简包里。应用部分，以及把它叠加到运行环境上的构建文件 |
| `docker-compose.yml` | 容器的启动配置 |
| `.env.example` | 配置样板，文件名以点开头，在 Linux 下用 `ls -a` 才能看到 |
| `install.sh` | 安装脚本，依次完成准备镜像、生成配置、启动服务 |
| `部署说明.md`、`部署说明.html` | 本文 |
| `samples` 文件夹 | Word、Excel、PowerPoint、PDF 样本各一份，用来测试上传和预览 |

## 4. 安装

### 4.1 上传并解压

把安装包传到服务器上，解压到一个固定的目录，完整包和精简包的做法相同。这个目录以后还要用来执行维护命令，不要放在临时目录里。下面以 `/opt` 为例：

```bash
unzip yueqian-1.1.0.zip -d /opt
cd /opt/yueqian-1.1.0
```

### 4.2 按需修改配置

使用默认配置时可以跳过这一步，默认的对外端口是 8080。需要修改时，先复制一份配置文件再编辑：

```bash
cp .env.example .env
vi .env
```

各项配置的含义如下，没有写进 `.env` 的项使用默认值。

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `HOST_PORT` | `8080` | 对外访问的端口 |
| `SITE_NAME` | `阅签` | 显示在页面左上角和浏览器标签上的名称 |
| `ADMIN_INITIAL_PASSWORD` | `Yueqian@2026` | 管理员初始密码，只在第一次启动和重置密码时生效 |
| `MAX_UPLOAD_MB` | `2048` | 单个文件的大小上限，单位 MB |
| `TZ` | `Asia/Shanghai` | 时区，影响导出表格里的确认时间 |
| `COOKIE_SECURE` | `false` | 通过 HTTPS 访问时改为 `true` |
| `TRUST_PROXY` | 空 | 前面有一层反向代理时填 `1` |

### 4.3 执行安装脚本

```bash
sh install.sh
```

脚本会准备镜像、在没有 `.env` 时用样板生成一份、启动容器，并等待服务就绪。看到「安装完成」和访问地址就表示成功。

准备镜像的方式取决于安装包：

- 完整包：导入包里的镜像文件，需要一两分钟，不需要联网。
- 精简包，服务器上已有 `runtime-1` 运行环境：在运行环境上叠加新的应用，生成这一版的镜像，几秒钟完成，不需要联网。
- 精简包，服务器上没有这个运行环境：从 Docker Hub 下载这一版的镜像。下载失败时脚本会停下来，提示改用完整包。

使用完整包时，也可以不用脚本，手动执行这三步，效果相同：

```bash
docker load -i yueqian-1.1.0-image.tar.gz
cp -n .env.example .env
docker compose up -d
```

### 4.4 检查是否正常

```bash
docker compose ps
```

状态一栏显示 `healthy` 表示服务正常，刚启动的十几秒内会显示 `health: starting`。也可以在服务器上直接请求接口：

```bash
curl http://127.0.0.1:8080/api/meta
```

返回一段包含 `siteName` 的文字即为正常。之后在浏览器中打开：

- 员工端：`http://服务器地址:8080`
- 管理后台：`http://服务器地址:8080/admin`

如果服务器开启了防火墙，需要放行所用的端口。

## 5. 首次使用

1. 打开管理后台，用初始密码 `Yueqian@2026` 登录。
2. 点击右上角的设置图标，选择「修改密码」，换成自己的密码。初始密码是公开的，这一步不要省略。
3. 在设置菜单的「部门名单」里录入本单位的部门，员工确认时从中选择。
4. 在设置菜单的「预览字体」里上传公文常用的字体，例如仿宋、楷体、小标宋。镜像只带有思源黑体和思源宋体，不上传时 Word 文档的预览会用这两种字体代替，文字不缺，版面与原稿略有出入。
5. 用 `samples` 文件夹里的样本新建一个批次，在员工端查看预览并签名确认，再回到后台导出表格，确认整个流程正常。测试完把这个批次删除。

## 6. 通过域名和 HTTPS 访问

需要用域名或 HTTPS 访问时，在阅签前面加一层反向代理。下面是 Nginx 的配置示例，证书路径和域名按实际情况替换。

```nginx
server {
    listen 443 ssl;
    server_name sign.example.com;

    ssl_certificate     /etc/nginx/ssl/sign.example.com.crt;
    ssl_certificate_key /etc/nginx/ssl/sign.example.com.key;

    # 允许上传的最大文件，不能小于 MAX_UPLOAD_MB
    client_max_body_size 2048m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 大文件上传和视频播放需要较长的超时时间，并关闭缓冲
        proxy_request_buffering off;
        proxy_buffering off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

同时在 `.env` 中设置下面两项，然后执行 `docker compose up -d` 使其生效：

```bash
COOKIE_SECURE=true
TRUST_PROXY=1
```

## 7. 日常维护

以下命令都在安装目录中执行。

### 7.1 查看状态和日志

```bash
docker compose ps
docker compose logs --tail 100 yueqian
```

### 7.2 重启、停止和启动

```bash
docker compose restart
docker compose stop
docker compose up -d
```

修改 `.env` 之后，执行 `docker compose up -d` 使新配置生效。

### 7.3 重置管理员密码

管理员忘记密码时，执行下面的命令把密码恢复为初始密码：

```bash
docker compose exec yueqian node server/reset-password.js
```

也可以直接指定新密码，长度为 8 至 64 位：

```bash
docker compose exec yueqian node server/reset-password.js 新密码
```

重置之后，已经登录的后台会话全部失效。

### 7.4 备份

数据库、上传的文件、生成的预览和上传的字体都在数据卷 `yueqian_yueqian-data` 里。下面的命令把它打包成一个文件，保存在当前目录，执行期间不需要停止服务：

```bash
docker run --rm --user root --entrypoint tar \
  -v yueqian_yueqian-data:/data -v "$PWD":/backup \
  zhangqilq/yueqian:latest czf "/backup/yueqian-backup-$(date +%Y%m%d).tar.gz" -C /data .
```

建议用计划任务定期执行，并把备份文件复制到另一台机器上。

### 7.5 恢复

恢复会用备份覆盖现有数据。先停止服务，恢复完成后再启动，命令中的备份文件名换成实际的名称：

```bash
docker compose stop
docker run --rm --user root --entrypoint sh \
  -v yueqian_yueqian-data:/data -v "$PWD":/backup \
  zhangqilq/yueqian:latest -c "find /data -mindepth 1 -delete && tar xzf /backup/yueqian-backup-20261201.tar.gz -C /data && chown -R node:node /data"
docker compose up -d
```

迁移到另一台服务器时，在新服务器上完成安装，再用这个方法把旧服务器的备份恢复进去。

### 7.6 升级

升级一般用精简包。把新版本的安装包解压到新的目录，旧目录里有 `.env` 的话复制过去，然后在新目录中执行安装脚本：

```bash
unzip yueqian-新版本号-lite.zip -d /opt
cp /opt/yueqian-1.1.0/.env /opt/yueqian-新版本号/
cd /opt/yueqian-新版本号
sh install.sh
```

数据卷的名称不随目录变化，升级后原有的数据都在。升级前建议先做一次备份。

下面两种情况需要改用新版本的完整包，步骤相同，只是解压的文件换成 `yueqian-新版本号.zip`：

- 新版本换了运行环境的编号。每个版本的发布说明里都写明它使用的运行环境编号。
- 服务器是用 1.0.0 的安装包部署的。1.0.0 的镜像没有拆分，服务器上还没有运行环境。

服务器上有哪些运行环境，可以这样查看：

```bash
docker images zhangqilq/yueqian
```

列表里标签为 `runtime-1` 的一行就是运行环境。清理不用的镜像时请保留它，被删掉以后下一次升级需要用完整包。旧版本的镜像在升级成功后可以删除，例如 `docker rmi zhangqilq/yueqian:旧版本号`，运行环境与新版本共用，不会被一起删掉。

### 7.7 卸载

```bash
docker compose down
```

这条命令只删除容器，数据卷仍然保留。确认数据不再需要时，再执行下面的命令删除数据卷，删除后无法恢复：

```bash
docker volume rm yueqian_yueqian-data
```

## 8. 常见问题

**启动时提示端口已被占用。** 在 `.env` 中把 `HOST_PORT` 改成一个空闲的端口，再执行 `docker compose up -d`。

**员工的电脑打不开页面，服务器本机可以。** 检查服务器防火墙和网络设备是否放行了对外端口。

**上传大文件失败。** 没有反向代理时，检查文件是否超过了 `MAX_UPLOAD_MB`。有反向代理时，还要检查代理的请求体大小上限和超时时间，参考第 6 节的配置。

**Word、Excel、PowerPoint 文件一直显示「正在生成预览」，或者提示无法在线预览。** 文档转换通常在几十秒内完成，页数很多的文档会更久。长时间没有结果时，执行 `docker compose logs --tail 100 yueqian` 查看是否有转换失败的记录，并确认服务器内存充足。受密码保护的文档和已损坏的文档无法转换，员工仍然可以下载原文件。

**预览里的字体和原稿不一样。** 在后台的「预览字体」里上传原稿使用的字体，然后点击「重新生成预览」。

**导出表格里的时间不对。** 检查 `.env` 中的 `TZ`，改为所在地的时区后执行 `docker compose up -d`。

**视频无法在线播放。** 在线播放由浏览器完成，MP4 格式的兼容性最好。其他格式无法播放时页面会提示下载，可以请发布文件的同事先把视频转成 MP4。

**部署在 ARM 架构的服务器上。** 完整包中的镜像只适用于 x86_64。ARM 服务器能访问 Docker Hub 时，使用精简包，安装脚本会下载对应架构的镜像。

## 9. 安全建议

- 部署后立即修改管理员的初始密码。
- 员工端不验证身份，建议只在内网开放。需要在外网访问时，放在 VPN 或单位统一的访问网关之后。
- 传输内容不应被窃听时，按第 6 节启用 HTTPS。
- 定期备份数据卷，并把备份保存在服务器之外。
