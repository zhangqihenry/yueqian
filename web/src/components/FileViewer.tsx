import { Suspense, useEffect, useState } from 'react';
import { downloadUrl, previewUrl, rawUrl, type FileInfo } from '../lib/api';
import { lazyWithReload } from '../lib/lazy';
import { formatSize } from '../lib/format';
import { FileKindIcon, IconDownload } from './Icons';

const PdfViewer = lazyWithReload(() => import('./PdfViewer'));
const PageSkeleton = lazyWithReload(() => import('./PdfViewer').then((module) => ({ default: module.PageSkeleton })));

function Fallback({ file, reason }: { file: FileInfo; reason: string }) {
  return (
    <div className="viewer-fallback">
      <span className="viewer-fallback-icon">
        <FileKindIcon kind={file.kind} size={30} strokeWidth={1.4} />
      </span>
      <strong>{file.name}</strong>
      <span className="muted">{reason}</span>
      <a className="btn btn-soft btn-md" href={downloadUrl(file)}>
        <IconDownload size={17} />
        <span>下载文件　{formatSize(file.size)}</span>
      </a>
    </div>
  );
}

function PdfBlock({ file, url }: { file: FileInfo; url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Fallback file={file} reason="文件无法在线显示，请下载后查看" />;
  return (
    <Suspense fallback={null}>
      <PdfViewer url={url} onError={() => setFailed(true)} />
    </Suspense>
  );
}

function VideoBlock({ file }: { file: FileInfo }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Fallback file={file} reason="浏览器无法播放这种视频格式，请下载后观看" />;
  return (
    <div className="viewer-video">
      <video src={rawUrl(file)} controls playsInline preload="metadata" onError={() => setFailed(true)} />
    </div>
  );
}

const TEXT_LIMIT = 512 * 1024;

function TextBlock({ file }: { file: FileInfo }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setText(null);
    setFailed(false);
    fetch(rawUrl(file), { headers: { Range: `bytes=0-${TEXT_LIMIT - 1}` } })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.arrayBuffer();
      })
      .then((buffer) => {
        if (cancelled) return;
        // 优先按 UTF-8 解码，失败时按国标编码解码
        try {
          setText(new TextDecoder('utf-8', { fatal: true }).decode(buffer));
        } catch {
          setText(new TextDecoder('gb18030').decode(buffer));
        }
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [file.id]);
  if (failed) return <Fallback file={file} reason="文件无法在线显示，请下载后查看" />;
  if (text === null) return <div className="viewer-text"><span className="sk" style={{ width: '60%', height: 14 }} /></div>;
  return (
    <div className="viewer-text">
      <pre>{text}</pre>
      {file.size > TEXT_LIMIT && <p className="muted">内容较长，此处只显示开头部分，完整内容请下载查看。</p>}
    </div>
  );
}

export function FileViewer({ file }: { file: FileInfo }) {
  switch (file.kind) {
    case 'pdf':
      return <PdfBlock file={file} url={rawUrl(file)} />;
    case 'office':
      if (file.preview === 'ready') return <PdfBlock file={file} url={previewUrl(file)} />;
      if (file.preview === 'pending') {
        return (
          <Suspense fallback={null}>
            <div className="pdf">
              <PageSkeleton caption="正在生成预览" />
            </div>
          </Suspense>
        );
      }
      return <Fallback file={file} reason="这份文件暂时无法在线预览，请下载后查看" />;
    case 'image':
      return (
        <div className="viewer-image">
          <img src={rawUrl(file)} alt={file.name} />
        </div>
      );
    case 'video':
      return <VideoBlock file={file} />;
    case 'audio':
      return (
        <div className="viewer-fallback">
          <span className="viewer-fallback-icon">
            <FileKindIcon kind="audio" size={30} strokeWidth={1.4} />
          </span>
          <strong>{file.name}</strong>
          <audio src={rawUrl(file)} controls preload="metadata" />
        </div>
      );
    case 'text':
      return <TextBlock file={file} />;
    default:
      return <Fallback file={file} reason="这种格式需要下载后查看" />;
  }
}
