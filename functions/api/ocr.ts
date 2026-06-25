/**
 * functions/api/ocr.ts
 * 运行在 Cloudflare 边缘节点的后端代理，完美绕过本地 GFW 限制
 */

export async function onRequestPost(context: any) {
  try {
    // 1. 获取前端传来的 Base64 图片
    const { base64Data, mimeType } = await context.request.json();

    // 2. 从 Cloudflare 安全环境变量中获取 API Key
    const apiKey = context.env.GEMINI_API_KEY;

    if (!apiKey) {
       return new Response(JSON.stringify({ error: "服务器未配置 GEMINI_API_KEY 环境变量" }), { 
         status: 500, headers: { "Content-Type": "application/json" } 
       });
    }

    const prompt = "你是一个制造业数据提取专家。请提取图片表格中的物料名称、长度和单位。严格且仅输出一个合法的 JSON 数组，格式如：[{\"name\": \"604#SP线\", \"length\": 1890.07, \"unit\": \"M\"}]。请不要输出任何 Markdown 标记、代码块标记或其他多余的解释性文字。";

    const requestBody = {
      contents: [{
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: base64Data } }
        ]
      }]
    };

    // 3. 由海外节点向 Google 发起请求
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    // 4. 清洗数据并返回给前端
    let jsonStr = data.candidates[0].content.parts[0].text;
    jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedData = JSON.parse(jsonStr);

    return new Response(JSON.stringify(parsedData), {
        status: 200,
        headers: { "Content-Type": "application/json" }
    });

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { 
      status: 500, headers: { "Content-Type": "application/json" } 
    });
  }
}
