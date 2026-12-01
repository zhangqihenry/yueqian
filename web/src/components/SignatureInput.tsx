import { useEffect, useRef, useState, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SignaturePad from 'signature_pad';
import ReactCrop, { type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { cls } from '../lib/format';
import { finalizeSignature, loadImageFile, makeCanvas, removeBackground } from '../lib/signature';
import { IconCrop, IconImage, IconPen, IconUndo, IconUpload } from './Icons';
import { Button, Segmented } from './ui';
import { toast } from './Toast';

type Mode = 'draw' | 'upload';

/* ---------- 手写 ---------- */

function DrawPad({ hidden, onChange }: { hidden: boolean; onChange: (value: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const pad = new SignaturePad(canvas, {
      minWidth: 0.9,
      maxWidth: 2.9,
      penColor: '#1b1915',
      throttle: 8,
      canvasContextOptions: { willReadFrequently: true },
    });
    padRef.current = pad;

    // 画布按设备像素比放大，尺寸变化后用已有笔迹数据重绘
    const fit = () => {
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      if (!width || !height) return;
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      if (canvas.width === Math.round(width * ratio) && canvas.height === Math.round(height * ratio)) return;
      const data = pad.toData();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.getContext('2d')!.scale(ratio, ratio);
      pad.clear();
      pad.fromData(data);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);

    const onBegin = () => setEmpty(false);
    const onEnd = () => changeRef.current(finalizeSignature(canvas));
    pad.addEventListener('beginStroke', onBegin);
    pad.addEventListener('endStroke', onEnd);
    return () => {
      observer.disconnect();
      pad.removeEventListener('beginStroke', onBegin);
      pad.removeEventListener('endStroke', onEnd);
      pad.off();
    };
  }, []);

  const clear = () => {
    padRef.current?.clear();
    setEmpty(true);
    onChange(null);
  };

  return (
    <div className="sig-pad" hidden={hidden}>
      <canvas ref={canvasRef} className="sig-canvas" aria-label="签名区域" />
      <span className="sig-baseline" />
      <AnimatePresence>
        {empty && (
          <motion.span className="sig-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            在此处签名
          </motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {!empty && (
          <motion.button
            type="button"
            className="sig-clear"
            onClick={clear}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileTap={{ scale: 0.92 }}
          >
            <IconUndo size={15} />
            重写
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 上传并裁剪 ---------- */

const INITIAL_CROP: PercentCrop = { unit: '%', x: 10, y: 25, width: 80, height: 50 };

function UploadPane({ hidden, onChange }: { hidden: boolean; onChange: (value: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [crop, setCrop] = useState<PercentCrop>(INITIAL_CROP);
  const [clean, setClean] = useState(true);
  const [result, setResult] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const stage = !source ? 'pick' : result ? 'done' : 'crop';

  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件');
      return;
    }
    try {
      const canvas = await loadImageFile(file);
      setSource({ canvas, url: canvas.toDataURL('image/jpeg', 0.9) });
      setCrop(INITIAL_CROP);
      setResult(null);
      onChange(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '无法读取这张图片');
    }
  };

  const apply = () => {
    if (!source) return;
    const { canvas } = source;
    const sx = (crop.x / 100) * canvas.width;
    const sy = (crop.y / 100) * canvas.height;
    const sw = Math.max(8, (crop.width / 100) * canvas.width);
    const sh = Math.max(8, (crop.height / 100) * canvas.height);
    // 裁剪区域统一缩到 1200 像素以内再处理
    const scale = Math.min(1, 1200 / Math.max(sw, sh));
    const cropped = makeCanvas(sw * scale, sh * scale);
    const ctx = cropped.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, cropped.width, cropped.height);
    const output = finalizeSignature(clean ? removeBackground(cropped) : cropped);
    if (!output) {
      toast.error('没有识别到笔迹，请调整裁剪范围');
      return;
    }
    setResult(output);
    onChange(output);
  };

  const reset = () => {
    setSource(null);
    setResult(null);
    onChange(null);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  };

  return (
    <div className="sig-upload" hidden={hidden}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <AnimatePresence mode="wait" initial={false}>
        {stage === 'pick' && (
          <motion.button
            key="pick"
            type="button"
            className={cls('sig-drop', dragging && 'is-dragging')}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <IconUpload size={22} />
            <span>选择或拖入签名照片</span>
          </motion.button>
        )}

        {stage === 'crop' && source && (
          <motion.div key="crop" className="sig-crop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="sig-crop-stage">
              <ReactCrop crop={crop} onChange={(_, percent) => setCrop(percent)} keepSelection minWidth={24} minHeight={16}>
                <img src={source.url} alt="待裁剪的签名照片" draggable={false} />
              </ReactCrop>
            </div>
            <div className="sig-crop-bar">
              <label className="switch">
                <input type="checkbox" checked={clean} onChange={(event) => setClean(event.target.checked)} />
                <i />
                <span>去除纸张底色</span>
              </label>
              <span className="grow" />
              <Button size="sm" onClick={reset}>
                换一张
              </Button>
              <Button size="sm" variant="soft" icon={<IconCrop size={15} />} onClick={apply}>
                完成裁剪
              </Button>
            </div>
          </motion.div>
        )}

        {stage === 'done' && result && (
          <motion.div key="done" className="sig-result" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <img src={result} alt="签名预览" />
            <div className="sig-result-actions">
              <Button size="sm" onClick={() => { setResult(null); onChange(null); }}>
                重新裁剪
              </Button>
              <Button size="sm" onClick={reset}>
                换一张
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 组合 ---------- */

export function SignatureInput({ onChange, invalid }: { onChange: (value: string | null) => void; invalid?: boolean }) {
  const [mode, setMode] = useState<Mode>('draw');
  const values = useRef<Record<Mode, string | null>>({ draw: null, upload: null });

  const update = (from: Mode, value: string | null) => {
    values.current[from] = value;
    if (from === mode) onChange(value);
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    onChange(values.current[next]);
  };

  return (
    <div className={cls('sig', invalid && 'is-invalid')}>
      <div className="sig-head">
        <span className="field-label">签名</span>
        <Segmented
          className="seg-sm"
          value={mode}
          onChange={switchMode}
          options={[
            { value: 'draw', label: <><IconPen size={15} />手写</> },
            { value: 'upload', label: <><IconImage size={15} />上传图片</> },
          ]}
        />
      </div>
      <DrawPad hidden={mode !== 'draw'} onChange={(value) => update('draw', value)} />
      <UploadPane hidden={mode !== 'upload'} onChange={(value) => update('upload', value)} />
    </div>
  );
}
