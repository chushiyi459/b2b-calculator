/**
 * src/utils/ai.ts
 * 前端只负责将图片发给自己的 Cloudflare 云函数
 */
export async function recognizeImageWithGemini(file: File): Promise<any> {
  // 将图片转换为 Base64
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]); 
    };
    reader.onerror = reject;
  });

  // 向自己的后端 API 发起请求，彻底告别跨域和墙
  const response = await fetch('/api/ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      base64Data,
      mimeType: file.type
    })
  });

  const text = await response.text();

  // 防呆校验：拦截 Vite 本地开发环境可能返回的 HTML 首页
  if (text.trim().startsWith('<')) {
    throw new Error("请勿在本地 npm run dev 环境下测试。请推送到 GitHub 后，在 Cloudflare 线上环境使用。");
  }

  const data = JSON.parse(text);

  if (!response.ok) {
    throw new Error(data.error || "服务器响应异常");
  }

  return data;
}
