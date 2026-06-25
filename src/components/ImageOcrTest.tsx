import React, { useState } from 'react';
import { Sparkles, Upload, AlertCircle, CheckCircle } from 'lucide-react';
import { recognizeImageWithGemini } from '../utils/ai';

interface ExtractionItem {
  name: string;
  length: number;
  unit: string;
}

export default function ImageOcrTest() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ExtractionItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const processFile = async (file: File) => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const parsedData = await recognizeImageWithGemini(file);
      if (Array.isArray(parsedData)) {
        setResult(parsedData);
      } else {
        setResult([parsedData]);
      }
    } catch (err: any) {
      setError(err.message || '识别失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div id="image-ocr-test-container" className="bg-white/40 border border-editorial-dark/15 p-5 md:p-6 rounded-none space-y-4">
      <div className="flex items-center gap-2 border-b border-editorial-dark/10 pb-3">
        <Sparkles className="w-4 h-4 text-editorial-dark" />
        <h3 className="text-xs uppercase tracking-widest font-bold text-editorial-dark">📸 智能识图核算录入 (OCR)</h3>
      </div>

      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed p-6 text-center transition-all ${
          dragActive
            ? 'border-editorial-dark bg-editorial-dark/5'
            : 'border-editorial-dark/20 hover:border-editorial-dark/40 bg-white/40'
        } relative cursor-pointer`}
      >
        <input
          id="ocr-file-upload"
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          disabled={loading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
        <div className="flex flex-col items-center justify-center space-y-2 pointer-events-none">
          <Upload className="w-8 h-8 text-editorial-dark/60" />
          <p className="text-xs font-semibold text-editorial-dark">拖拽工程图纸/报表图片至此，或点击上传</p>
          <p className="text-[10px] text-editorial-muted">支持常用图片格式，AI 自动提取物料及长度参数</p>
        </div>
      </div>

      {loading && (
        <div className="bg-editorial-dark/5 border border-editorial-dark/15 p-4 flex items-center justify-center gap-3 text-xs text-editorial-dark font-mono relative overflow-hidden">
          <div className="w-4 h-4 border-2 border-editorial-dark border-t-transparent rounded-full animate-spin"></div>
          <span>正在通过 Gemini 3.5 智能中枢解析图纸表格数据...</span>
          <div className="absolute left-0 right-0 h-0.5 bg-editorial-dark/30 top-0 animate-pulse" />
        </div>
      )}

      {error && (
        <div className="bg-red-50/60 border border-red-200 text-red-950 p-4 text-xs flex gap-2.5 items-start">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">解析发生错误：</span>
            <span className="font-mono">{error}</span>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50/60 border border-emerald-200 p-2.5">
            <CheckCircle className="w-4 h-4 text-emerald-700 animate-pulse" />
            <span>智能解析成功！已自动为您提取结构化数据：</span>
          </div>

          <div className="border border-editorial-dark/10 bg-white/60 overflow-hidden">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="bg-editorial-dark/5 border-b border-editorial-dark/10">
                  <th className="p-2.5 font-bold text-editorial-dark">物料名称</th>
                  <th className="p-2.5 font-bold text-editorial-dark text-right">提取长度</th>
                  <th className="p-2.5 font-bold text-editorial-dark text-center">单位</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-editorial-dark/5">
                {result.map((item, idx) => (
                  <tr key={idx} className="hover:bg-editorial-dark/5 transition-colors">
                    <td className="p-2.5 text-editorial-dark font-sans">{item.name || '-'}</td>
                    <td className="p-2.5 text-editorial-dark text-right font-bold">
                      {typeof item.length === 'number' ? item.length.toFixed(2) : (item.length || '0')}
                    </td>
                    <td className="p-2.5 text-editorial-dark text-center">{item.unit || 'M'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <details className="group">
            <summary className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted cursor-pointer select-none list-none flex items-center gap-1 hover:text-editorial-dark">
              <span className="transition-transform group-open:rotate-90">▶</span>
              查看原始 JSON 数据
            </summary>
            <pre className="bg-editorial-dark/5 p-3 text-[11px] font-mono text-editorial-dark/80 mt-2 overflow-x-auto border border-editorial-dark/10 max-h-48">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
